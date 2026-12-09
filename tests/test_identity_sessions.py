"""03-01 · Contas, sessões e isolamento por comércio (FR-01, FR-02, NFR-06, D-008, T-019)."""

import asyncio
import logging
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
# hashlib.pbkdf2_hmac("sha256", b"senha-forte-123", b"mesa10-salt-0001", 1000).hex()
EXPECTED_VECTOR_HEX = "5fda2a5e2e095cda417ec8ce5657a5b37708d5298649ab07a306200ac1aaa77d"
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
    stored = asyncio.run(identity.hash_password(PASSWORD, iterations=1_000))
    assert PASSWORD not in stored and stored.startswith("pbkdf2_sha256$1000$")
    assert asyncio.run(identity.verify_password(PASSWORD, stored))
    assert not asyncio.run(identity.verify_password("outra-senha-123", stored))
    assert not asyncio.run(identity.verify_password(PASSWORD, None))
    assert not asyncio.run(identity.verify_password(PASSWORD, "lixo"))


def test_d008_pbkdf2_fixed_vector_shared_by_cpython_and_webcrypto():
    """Vetor fixo calculado com hashlib.pbkdf2_hmac. No pytest roda só o caminho
    CPython; o caminho WebCrypto (Pyodide) foi conferido com o mesmo vetor no
    `pywrangler dev` (ver spec), para um hash criado num runtime valer no outro."""
    digest = asyncio.run(identity.pbkdf2_sha256(b"senha-forte-123", b"mesa10-salt-0001", 1_000))
    assert digest.hex() == EXPECTED_VECTOR_HEX
    stored = "pbkdf2_sha256$1000$" + identity._b64(b"mesa10-salt-0001") + "$" + identity._b64(digest)
    assert asyncio.run(identity.verify_password("senha-forte-123", stored))


def test_d008_session_table_stores_only_token_hash(world):
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    token = client.cookies.get(api.SESSION_COOKIE)
    stored = world.db.conn.execute("SELECT id FROM sessions").fetchone()[0]
    assert token and stored == identity.session_id_for(token) and token not in stored


def test_d008_pbkdf2_cost_measured_locally():
    """Estimativa local do custo do hash real; CPU no Workers Free não verificada (D-005)."""
    started = time.perf_counter()
    asyncio.run(identity.hash_password(PASSWORD))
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
        response = a_client.request(method, path, params={"commerce_id": b_ids["commerce_id"]},
                                    headers={"X-Commerce-Id": b_ids["commerce_id"]})
        if "{" in route_path:  # rota que recebe ID: o recurso de B não existe para A
            assert response.status_code in (403, 404), (method, route_path)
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


# --- Casos adicionais pedidos na revisão da issue #8 ------------------------


def _add_member(db, commerce_id: str, role: str, email: str) -> str:
    """Gerente/funcionário entram por convite na 03-02; aqui são inseridos direto
    no banco só para provar que FR-01 vale para os três papéis."""
    member_id = identity.new_id()
    db.conn.execute(
        "INSERT INTO members (id, commerce_id, name, email, role, status, password_hash)"
        " VALUES (?, ?, ?, ?, ?, 'active', ?)",
        (member_id, commerce_id, f"Pessoa {role}", email, role, asyncio.run(identity.hash_password(PASSWORD))),
    )
    db.conn.commit()
    return member_id


def test_unit_actor_is_immutable_and_carries_commerce():
    actor = identity.Actor(member_id="m1", commerce_id="c1", role="owner")
    assert (actor.member_id, actor.commerce_id, actor.role) == ("m1", "c1", "owner")
    with pytest.raises(AttributeError):
        actor.commerce_id = "c2"  # type: ignore[misc]


@pytest.mark.parametrize(
    ("raw", "expected"),
    [(" Ana@Exemplo.COM ", "ana@exemplo.com"), ("ana@exemplo.com", "ana@exemplo.com"),
     ("sem-arroba", None), ("@exemplo.com", None), ("ana@semponto", None),
     ("ana maria@exemplo.com", None), ("a" * 250 + "@ex.com", None)],
)
def test_unit_normalize_email(raw, expected):
    assert identity.normalize_email(raw) == expected


def test_unit_password_rules_and_tokens():
    assert identity.password_problem("x" * 9) and identity.password_problem("x" * 129)
    assert identity.password_problem("x" * 10) is None and identity.password_problem("x" * 128) is None
    tokens = {identity.new_session_token() for _ in range(50)}
    assert len(tokens) == 50 and all(len(t) >= 43 for t in tokens)
    sid = identity.session_id_for("abc")
    assert len(sid) == 64 and sid == identity.session_id_for("abc") != identity.session_id_for("abd")
    assert identity.session_expires_at(START) == "2026-12-09T00:00:00Z"
    assert not asyncio.run(identity.verify_password(PASSWORD, "bcrypt$1000$AAAA$AAAA"))


def test_fr01_password_never_in_db_responses_or_logs(world, caplog):
    caplog.set_level(logging.DEBUG)
    client = world.client()
    signup = client.post("/auth/signup", json={"commerce_name": "Padaria", "owner_name": "Ana",
                                               "email": "a@exemplo.com", "password": PASSWORD})
    login = client.post("/auth/login", json={"email": "a@exemplo.com", "password": PASSWORD})
    stored = world.db.conn.execute("SELECT password_hash FROM members").fetchone()[0]
    assert stored.startswith("pbkdf2_sha256$") and PASSWORD not in stored
    dump = "\n".join(world.db.conn.iterdump())
    assert PASSWORD not in dump
    assert PASSWORD not in signup.text and PASSWORD not in login.text
    assert "password_hash" not in signup.text and "pbkdf2" not in login.text
    assert PASSWORD not in caplog.text


@pytest.mark.parametrize(
    "payload",
    [{"email": "a@exemplo.com", "password": PASSWORD, "owner_name": "Ana"},       # sem comércio
     {"commerce_name": "P", "owner_name": "Ana", "password": PASSWORD},          # sem e-mail
     {"commerce_name": "P", "owner_name": "Ana", "email": "a@exemplo.com"},      # sem senha
     {"commerce_name": " ", "owner_name": "Ana", "email": "a@exemplo.com", "password": PASSWORD},
     {"commerce_name": "P", "owner_name": "Ana", "email": "invalido", "password": PASSWORD},
     {"commerce_name": "P", "owner_name": "Ana", "email": "a@exemplo.com", "password": "x" * 129}],
)
def test_fr01_signup_rejects_missing_or_invalid_fields(world, payload):
    response = world.client().post("/auth/signup", json=payload)
    assert response.status_code == 422
    assert world.db.conn.execute("SELECT COUNT(*) FROM commerces").fetchone()[0] == 0
    assert api.SESSION_COOKIE not in response.headers.get("set-cookie", "")


@pytest.mark.parametrize("payload", [{}, {"email": "a@exemplo.com"}, {"password": PASSWORD},
                                     {"email": "", "password": PASSWORD}])
def test_fr01_login_rejects_missing_fields(world, payload):
    _signup(world.client(), "Padaria", "a@exemplo.com")
    response = world.client().post("/auth/login", json=payload)
    assert response.status_code in (401, 422)
    assert api.SESSION_COOKIE not in response.headers.get("set-cookie", "")


def test_fr01_manager_and_staff_can_log_in_and_out(world):
    owner = _signup(world.client(), "Padaria", "dono@exemplo.com")
    for role in ("manager", "staff"):
        _add_member(world.db, owner["commerce"]["id"], role, f"{role}@exemplo.com")
        client = world.client()
        login = client.post("/auth/login", json={"email": f"{role}@exemplo.com", "password": PASSWORD})
        assert login.status_code == 200 and login.json()["member"]["role"] == role
        assert client.get("/auth/session").json()["commerce"]["id"] == owner["commerce"]["id"]
        assert client.post("/auth/logout").status_code == 204
        assert client.get("/auth/session").status_code == 401


@pytest.mark.parametrize("token", ["", "x", "token-aleatorio-que-nunca-existiu", "A" * 43])
def test_t019_random_or_tampered_token_is_rejected(world, token):
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    real = client.cookies.get(api.SESSION_COOKIE)
    client.cookies.clear()
    client.cookies.set(api.SESSION_COOKIE, token or real[:-1] + ("A" if real[-1] != "A" else "B"))
    assert client.get("/auth/session").status_code == 401


def test_t019_session_hash_from_db_is_not_a_valid_cookie(world):
    """Quem ler a tabela sessions não consegue usar o valor guardado como cookie."""
    client = world.client()
    _signup(client, "Padaria", "a@exemplo.com")
    stored = world.db.conn.execute("SELECT id FROM sessions").fetchone()[0]
    client.cookies.clear()
    client.cookies.set(api.SESSION_COOKIE, stored)
    assert client.get("/auth/session").status_code == 401


def test_t019_commerce_id_in_body_does_not_switch_commerce(world):
    _signup(world.client(), "Padaria A", "a@exemplo.com")
    b = _signup(world.client(), "Mercado B", "b@exemplo.com")
    client = world.client()
    login = client.post("/auth/login", json={"email": "a@exemplo.com", "password": PASSWORD,
                                             "commerce_id": b["commerce"]["id"]},
                        headers={"X-Commerce-Id": b["commerce"]["id"]})
    assert login.json()["commerce"]["name"] == "Padaria A"
    signup = world.client().post("/auth/signup", json={
        "commerce_name": "Novo C", "owner_name": "C", "email": "c@exemplo.com",
        "password": PASSWORD, "commerce_id": b["commerce"]["id"]})
    assert signup.json()["commerce"]["id"] != b["commerce"]["id"]
    assert world.db.conn.execute(
        "SELECT COUNT(*) FROM members WHERE commerce_id = ?", (b["commerce"]["id"],)).fetchone()[0] == 1


def test_nfr06_cookie_is_not_sent_over_plain_http(world):
    """O atributo Secure faz o cliente não enviar a sessão sem HTTPS. O redirecionamento
    para HTTPS e o TLS são da Cloudflare: não verificados localmente."""
    https = world.client()
    _signup(https, "Padaria", "a@exemplo.com")
    http = TestClient(https.app, base_url="http://testserver")
    http.cookies = https.cookies
    assert http.get("/auth/session").status_code == 401
    assert https.get("/auth/session").status_code == 200


def test_e2e_two_accounts_signup_login_cross_access_logout(world):
    # Cadastro das duas contas, cada uma no seu navegador.
    a_browser, b_browser = world.client(), world.client()
    a = _signup(a_browser, "Padaria A", "a@exemplo.com")
    b = _signup(b_browser, "Mercado B", "b@exemplo.com")
    assert a_browser.post("/auth/logout").status_code == 204
    assert b_browser.post("/auth/logout").status_code == 204

    # Login de novo, com e-mail em caixa diferente.
    assert a_browser.post("/auth/login", json={"email": "A@exemplo.com", "password": PASSWORD}).status_code == 200
    assert b_browser.post("/auth/login", json={"email": "B@exemplo.com", "password": PASSWORD}).status_code == 200
    assert a_browser.get("/auth/session").json()["commerce"]["id"] == a["commerce"]["id"]
    assert b_browser.get("/auth/session").json()["commerce"]["id"] == b["commerce"]["id"]

    # Acesso cruzado por ID nos dois sentidos: 404 sem vazar nome ou e-mail.
    cross_ab = a_browser.get(f"/members/{b['member']['id']}")
    cross_ba = b_browser.get(f"/members/{a['member']['id']}")
    assert cross_ab.status_code == cross_ba.status_code == 404
    assert "b@exemplo.com" not in cross_ab.text and "a@exemplo.com" not in cross_ba.text
    assert a_browser.get(f"/members/{a['member']['id']}").json()["email"] == "a@exemplo.com"

    # Logout de A não derruba B.
    assert a_browser.post("/auth/logout").status_code == 204
    assert a_browser.get("/auth/session").status_code == 401
    assert b_browser.get("/auth/session").status_code == 200
    assert b_browser.post("/auth/logout").status_code == 204
    assert b_browser.get("/auth/session").status_code == 401


def test_fr01_signup_race_on_same_email_still_returns_409(world, monkeypatch):
    """Dois cadastros simultâneos passam pela checagem prévia; o índice único decide."""
    from app.adapters import d1_identity as store

    _signup(world.client(), "Padaria A", "a@exemplo.com")

    async def never_taken(db, email):
        return False

    monkeypatch.setattr(store, "email_taken", never_taken)
    response = world.client().post("/auth/signup", json={
        "commerce_name": "Padaria B", "owner_name": "B", "email": "A@exemplo.com", "password": PASSWORD})
    assert response.status_code == 409
    assert world.db.conn.execute("SELECT COUNT(*) FROM commerces").fetchone()[0] == 1  # batch desfeito


def test_signup_other_db_failure_is_not_reported_as_409(world, monkeypatch):
    async def broken_batch(statements):
        raise RuntimeError("D1_ERROR: Network connection lost.")

    monkeypatch.setattr(world.db, "batch", broken_batch)
    client = TestClient(world.client().app, base_url="https://testserver", raise_server_exceptions=False)
    response = client.post("/auth/signup", json={
        "commerce_name": "Padaria", "owner_name": "Ana", "email": "a@exemplo.com", "password": PASSWORD})
    assert response.status_code == 500
    assert "e-mail" not in response.text
    assert api.SESSION_COOKIE not in response.headers.get("set-cookie", "")


def test_d008_dummy_hash_is_precomputed_for_default_cost():
    """Login com e-mail inexistente custa um hash só, também na primeira vez."""
    stored = identity._dummy_hashes[identity.PBKDF2_ITERATIONS]
    assert stored.startswith(f"pbkdf2_sha256${identity.PBKDF2_ITERATIONS}$")
    assert asyncio.run(identity.verify_password("mesa10-dummy-password", stored))
