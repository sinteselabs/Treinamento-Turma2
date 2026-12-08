import asyncio
import sqlite3
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.adapters.cloudflare import (
    EXPECTED_TABLES,
    check_d1_schema,
    enqueue_smoke_task,
    handle_scheduled,
    process_queue_batch,
)
from app.main import app

MIGRATION_PATH = (
    Path(__file__).resolve().parent.parent
    / "backend"
    / "migrations"
    / "0001_init.sql"
)


class _FakeD1Statement:
    def __init__(self, conn: sqlite3.Connection, sql: str) -> None:
        self._conn = conn
        self._sql = sql

    async def all(self) -> SimpleNamespace:
        cursor = self._conn.execute(self._sql)
        columns = [desc[0] for desc in cursor.description or []]
        rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
        return SimpleNamespace(results=rows)


class _FakeD1Database:
    def __init__(self, apply_migration: bool = True) -> None:
        self._conn = sqlite3.connect(":memory:", check_same_thread=False)
        self._conn.execute("PRAGMA foreign_keys = ON;")
        if apply_migration:
            self._conn.executescript(MIGRATION_PATH.read_text(encoding="utf-8"))

    def prepare(self, sql: str) -> _FakeD1Statement:
        return _FakeD1Statement(self._conn, sql)

    def close(self) -> None:
        self._conn.close()


class _FakeQueue:
    def __init__(self) -> None:
        self.sent: list[dict[str, str]] = []

    async def send(self, payload: dict[str, str]) -> None:
        self.sent.append(payload)


class _FakeQueueMessage:
    def __init__(self, body: dict[str, str]) -> None:
        self.body = body
        self.acked = False

    def ack(self) -> None:
        self.acked = True


def _asgi_with_env(env: dict[str, object]):
    async def wrapped(scope, receive, send):
        scope["env"] = env
        await app(scope, receive, send)

    return wrapped


def test_t003_d1_schema_check_passes_with_0001_init_sql():
    db = _FakeD1Database(apply_migration=True)
    try:
        result = asyncio.run(check_d1_schema(db))
    finally:
        db.close()

    assert result["bound"] is True
    assert result["ok"] is True
    assert result["table_count"] == len(EXPECTED_TABLES)
    assert result["missing_tables"] == []


def test_t003_d1_schema_check_reports_missing_tables_on_empty_db():
    db = _FakeD1Database(apply_migration=False)
    try:
        result = asyncio.run(check_d1_schema(db))
    finally:
        db.close()

    assert result["bound"] is True
    assert result["ok"] is False
    assert result["table_count"] == 0
    assert set(result["missing_tables"]) == EXPECTED_TABLES


def test_t003_health_bindings_reports_ok_in_preview():
    db = _FakeD1Database(apply_migration=True)
    queue = _FakeQueue()
    env = {
        "APP_ENV": "preview",
        "DB": db,
        "AUTOMATION_QUEUE": queue,
        "AI": object(),
    }
    try:
        with TestClient(_asgi_with_env(env)) as client:
            response = client.get("/health/bindings")
    finally:
        db.close()

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["env"] == "preview"
    assert body["d1"]["ok"] is True
    assert body["queue_bound"] is True
    assert body["ai_bound"] is True


def test_t003_health_bindings_is_disabled_in_pilot():
    env = {"APP_ENV": "pilot"}
    with TestClient(_asgi_with_env(env)) as client:
        response = client.get("/health/bindings")

    assert response.status_code == 404


def test_t003_health_bindings_is_disabled_when_app_env_is_missing():
    with TestClient(app) as client:
        response = client.get("/health/bindings")

    assert response.status_code == 404


def test_t003_queue_smoke_enqueues_in_preview():
    queue = _FakeQueue()
    env = {"APP_ENV": "preview", "AUTOMATION_QUEUE": queue}
    with TestClient(_asgi_with_env(env)) as client:
        response = client.post("/health/queue-smoke")

    assert response.status_code == 200
    assert response.json()["status"] == "enqueued"
    assert queue.sent == [{"task_id": "smoke-preview", "kind": "smoke"}]


def test_t003_queue_smoke_is_disabled_in_pilot_and_without_env():
    with TestClient(_asgi_with_env({"APP_ENV": "pilot"})) as client:
        assert client.post("/health/queue-smoke").status_code == 404

    with TestClient(app) as client:
        assert client.post("/health/queue-smoke").status_code == 404


def test_t003_queue_producer_and_consumer_ack_messages():
    queue = _FakeQueue()
    payload = asyncio.run(enqueue_smoke_task(queue, task_id="smoke-001"))
    assert queue.sent == [{"task_id": "smoke-001", "kind": "smoke"}]

    messages = [_FakeQueueMessage(payload), _FakeQueueMessage({"task_id": "smoke-002"})]
    batch = SimpleNamespace(messages=messages)
    summary = asyncio.run(process_queue_batch(batch))

    assert summary == {"processed": 2}
    assert all(msg.acked for msg in messages)


def test_t003_scheduled_cron_handler_verifies_d1():
    db = _FakeD1Database(apply_migration=True)
    controller = SimpleNamespace(cron="*/30 * * * *")
    env = {"DB": db}
    try:
        summary = asyncio.run(handle_scheduled(controller, env))
    finally:
        db.close()

    assert summary == {"cron": "*/30 * * * *", "d1_ok": True}
