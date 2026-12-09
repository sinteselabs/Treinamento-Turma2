"""03-01 · Contas, sessões e isolamento por comércio (FR-01, FR-02, NFR-06, D-008, T-019)."""

import asyncio
import sqlite3
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.api import identity as api
from app.domain import identity
from app.main import app

MIGRATIONS = Path(__file__).resolve().parent.parent / "backend" / "migrations"
START = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)
PASSWORD = "senha-forte-123"
# Rotas de diagnóstico e documentação que não expõem dado de comércio.
NON_COMMERCE_PATHS = {"/health", "/health/bindings", "/openapi.json", "/docs", "/redoc",
                      "/docs/oauth2-redirect"}


class _Stmt:
    def __init__(self, conn: sqlite3.Connection, sql: str, params: tuple = ()) -> None:
        self.conn, self.sql, self.params = conn, sql, params

    def bind(self, *params):
        assert None not in params, "D1 no Pyodide rejeita None em bind"
        return _Stmt(self.conn, self.sql, params)

    async def first(self):
        cursor = self.conn.execute(self.sql, self.params)
        row = cursor.fetchone()
        if row is None:
            return None
        return dict(zip([d[0] for d in cursor.description], row))

    async def run(self):
        self.conn.execute(self.sql, self.params)
        self.conn.commit()
        return SimpleNamespace(success=True)


class _FakeD1:
    """SQLite com a mesma interface usada do D1 (prepare/bind/first/run/batch)."""

    def __init__(self) -> None:
        self.conn = sqlite3.connect(":memory:", check_same_thread=False)
        self.conn.execute("PRAGMA foreign_keys = ON;")
        for migration in sorted(MIGRATIONS.glob("*.sql")):
            self.conn.executescript(migration.read_text(encoding="utf-8"))

    def prepare(self, sql: str) -> _Stmt:
        return _Stmt(self.conn, sql)

    async def batch(self, statements):
        try:
            for stmt in statements:
                self.conn.execute(stmt.sql, stmt.params)
        except Exception:
            self.conn.rollback()
            raise
        self.conn.commit()


class _Clock:
    def __init__(self) -> None:
        self.now = START

    def __call__(self) -> datetime:
        return self.now


@pytest.fixture
def world(monkeypatch):
    # Hash real (600 mil iterações) é medido em teste próprio; aqui fica rápido.
    monkeypatch.setattr(identity, "PBKDF2_ITERATIONS", 1_000)
    db, clock = _FakeD1(), _Clock()

    async def asgi(scope, receive, send):
        scope["env"] = {"DB": db, "APP_ENV": "local"}
        await app(scope, receive, send)

    app.dependency_overrides[api.get_now] = clock
    yield SimpleNamespace(db=db, clock=clock, client=lambda: TestClient(asgi, base_url="https://testserver"))
    app.dependency_overrides.clear()
    db.conn.close()


def _commerce_routes():
    """(método, caminho) de todas as rotas da API, lidas do OpenAPI para incluir
    routers aninhados; rota com include_in_schema=False exigiria revisão manual."""
    for path, operations in app.openapi()["paths"].items():
        if path in NON_COMMERCE_PATHS | api.PUBLIC_PATHS:
            continue
        for method in operations:
            yield method.upper(), path


def _signup(client, name: str, email: str):
    response = client.post(
        "/auth/signup",
        json={"commerce_name": name, "owner_name": f"Dono {name}", "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201, response.text
    return response.json()


# --- Unidade: senha e token (D-008) ---------------------------------------


def test_d008_password_hash_roundtrip_and_never_stores_plain_text():
    stored = identity.hash_password(PASSWORD, iterations=1_000)
    assert PASSWORD not in stored and stored.startswith("pbkdf2_sha256$1000$")
    assert identity.verify_password(PASSWORD, stored)
    assert not identity.verify_password("outra-senha-123", stored)
    assert not identity.verify_password(PASSWORD, None)
    assert not identity.verify_password(PASSWORD, "lixo")


def test_d008_session_table_stores_only_token_hash(world):
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    token = client.cookies.get(api.SESSION_COOKIE)
    stored = world.db.conn.execute("SELECT id FROM sessions").fetchone()[0]
    assert token and stored == identity.session_id_for(token) and token not in stored


def test_d008_pbkdf2_cost_measured_locally():
    """Estimativa local do custo do hash real; CPU no Workers Free não verificada (D-005)."""
    started = time.perf_counter()
    identity.hash_password(PASSWORD)
    elapsed_ms = (time.perf_counter() - started) * 1000
    print(f"\nPBKDF2 {identity.PBKDF2_ITERATIONS} iterações: {elapsed_ms:.0f} ms")
    assert elapsed_ms > 10  # registra que o hash forte excede 10 ms mesmo em CPython nativo


# --- FR-01: cadastro, login, logout e expiração ---------------------------


def test_fr01_signup_sets_secure_session_cookie(world):
    client = world.client()
    response = client.post(
        "/auth/signup",
        json={"commerce_name": "Padaria", "owner_name": "Ana", "email": " Ana@Exemplo.com ", "password": PASSWORD},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["member"]["email"] == "ana@exemplo.com" and body["member"]["role"] == "owner"
    cookie = response.headers["set-cookie"].lower()
    for flag in ("httponly", "secure", "samesite=lax", "max-age=43200", "path=/"):
        assert flag in cookie
    assert "password" not in response.text


def test_fr01_signup_rejects_duplicate_email_and_weak_password(world):
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    dup = client.post("/auth/signup", json={"commerce_name": "Outra", "owner_name": "B",
                                            "email": "A@exemplo.com", "password": PASSWORD})
    weak = client.post("/auth/signup", json={"commerce_name": "Outra", "owner_name": "B",
                                             "email": "b@exemplo.com", "password": "curta"})
    assert dup.status_code == 409 and weak.status_code == 422


def test_fr01_login_logout_and_session(world):
    _signup(world.client(), "Padaria", "a@exemplo.com")
    client = world.client()
    assert client.get("/auth/session").status_code == 401

    wrong = client.post("/auth/login", json={"email": "a@exemplo.com", "password": "errada-errada"})
    unknown = client.post("/auth/login", json={"email": "x@exemplo.com", "password": PASSWORD})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()  # não revela se o e-mail existe

    assert client.post("/auth/login", json={"email": "A@EXEMPLO.com", "password": PASSWORD}).status_code == 200
    token = client.cookies.get(api.SESSION_COOKIE)
    assert client.get("/auth/session").json()["commerce"]["name"] == "Padaria"

    logout = client.post("/auth/logout")
    assert logout.status_code == 204 and "max-age=0" in logout.headers["set-cookie"].lower()
    # Token antigo reapresentado depois do logout não vale mais (revogado no banco).
    client.cookies.set(api.SESSION_COOKIE, token)
    assert client.get("/auth/session").status_code == 401


def test_fr01_session_expires_after_ttl(world):
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    world.clock.now = START + identity.SESSION_TTL - timedelta(seconds=1)
    assert client.get("/auth/session").status_code == 200
    world.clock.now = START + identity.SESSION_TTL
    assert client.get("/auth/session").status_code == 401


def test_fr01_disabled_member_loses_session(world):
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    world.db.conn.execute("UPDATE members SET status = 'disabled'")
    assert client.get("/auth/session").status_code == 401
    assert client.post("/auth/login", json={"email": "a@exemplo.com", "password": PASSWORD}).status_code == 401


# --- FR-02 / NFR-06 / T-019: isolamento entre comércios -------------------


def test_t019_every_commerce_route_requires_session(world):
    """Rota nova sem `require_actor` falha aqui (risco da spec: rota esquecida)."""
    client = world.client()
    checked = 0
    for method, route_path in _commerce_routes():
        path = route_path.replace("{", "").replace("}", "")
        assert client.request(method, path).status_code == 401, (method, route_path)
        checked += 1
    assert checked >= 2


def test_t019_cross_commerce_access_by_id_is_denied_on_every_route(world):
    a_client, b_client = world.client(), world.client()
    a = _signup(a_client, "Padaria A", "a@exemplo.com")
    b = _signup(b_client, "Mercado B", "b@exemplo.com")
    b_ids = {"member_id": b["member"]["id"], "commerce_id": b["commerce"]["id"]}

    checked = 0
    for method, route_path in _commerce_routes():
        path = route_path.format(**b_ids)  # KeyError aqui = parâmetro novo sem ID de B
        response = a_client.request(method, path, params={"commerce_id": b_ids["commerce_id"]})
        # Nada do comércio B aparece para a sessão de A, nem pedindo o ID dele.
        assert b["member"]["id"] not in response.text, (method, route_path)
        assert b["commerce"]["id"] not in response.text, (method, route_path)
        checked += 1
    assert checked >= 2

    assert a_client.get(f"/members/{a['member']['id']}").status_code == 200
    assert a_client.get(f"/members/{b['member']['id']}").status_code == 404
    assert b_client.get(f"/members/{a['member']['id']}").status_code == 404


def test_t019_commerce_comes_from_session_not_from_browser(world):
    a_client, b_client = world.client(), world.client()
    _signup(a_client, "Padaria A", "a@exemplo.com")
    b = _signup(b_client, "Mercado B", "b@exemplo.com")
    response = a_client.get("/auth/session", params={"commerce_id": b["commerce"]["id"]},
                            headers={"X-Commerce-Id": b["commerce"]["id"]})
    assert response.json()["commerce"]["name"] == "Padaria A"


def test_t019_store_member_lookup_is_scoped_by_commerce(world):
    from app.adapters import d1_identity as store

    a = _signup(world.client(), "Padaria A", "a@exemplo.com")
    b = _signup(world.client(), "Mercado B", "b@exemplo.com")
    assert asyncio.run(store.get_member(world.db, a["commerce"]["id"], b["member"]["id"])) is None
