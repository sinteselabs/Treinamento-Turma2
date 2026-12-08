"""Cloudflare runtime adapters for D1, Queues, Cron, and Workers AI.

Tarefa: 01-03 (Issue #3) · Decisões: D-003, D-004, D-005 · Teste: T-003.
Keeps bindings behind small, testable helpers that work both inside Cloudflare
Python Workers (Pyodide JsProxy objects) and under local pytest fakes.
"""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger("mesa10.cloudflare")

# 7 core tables created by backend/migrations/0001_init.sql (01-05 / T-025).
EXPECTED_TABLES: frozenset[str] = frozenset(
    {
        "commerces",
        "members",
        "member_permissions",
        "channel_connections",
        "reviews",
        "responses",
        "automation_configs",
    }
)


def get_binding(env: Any, name: str) -> Any:
    """Safely read a Cloudflare binding or var from an env object or mapping."""
    if env is None:
        return None
    if isinstance(env, dict):
        return env.get(name)
    return getattr(env, name, None)


def _to_python(value: Any) -> Any:
    """Convert Pyodide JsProxy values to native Python structures when present."""
    to_py = getattr(value, "to_py", None)
    if callable(to_py):
        return to_py()
    return value


async def check_d1_schema(db: Any) -> dict[str, Any]:
    """Verify the 0001_init.sql tables exist in D1 without reading any row data (D-004)."""
    if db is None:
        return {
            "bound": False,
            "ok": False,
            "table_count": 0,
            "missing_tables": sorted(EXPECTED_TABLES),
        }

    stmt = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    raw_result = await stmt.all()
    rows = _to_python(getattr(raw_result, "results", raw_result)) or []

    found_tables: set[str] = set()
    for row in rows:
        item = _to_python(row)
        if isinstance(item, dict) and "name" in item:
            found_tables.add(str(item["name"]))
        elif isinstance(item, (list, tuple)) and item:
            found_tables.add(str(item[0]))

    missing = sorted(EXPECTED_TABLES - found_tables)
    return {
        "bound": True,
        "ok": len(missing) == 0,
        "table_count": len(found_tables & EXPECTED_TABLES),
        "missing_tables": missing,
    }


async def enqueue_smoke_task(
    queue: Any,
    task_id: str,
    kind: str = "smoke",
) -> dict[str, str]:
    """Send a minimal ID-only smoke payload to AUTOMATION_QUEUE (D-004, D-005)."""
    payload = {"task_id": task_id, "kind": kind}
    await queue.send(payload)
    return payload


async def process_queue_batch(batch: Any) -> dict[str, int]:
    """Consume a Cloudflare Queue batch and ack each message (T-003)."""
    messages = getattr(batch, "messages", None) or []
    processed = 0
    for message in messages:
        # Never log raw message contents to avoid leaking PII (D-004).
        ack = getattr(message, "ack", None)
        if callable(ack):
            ack()
        processed += 1

    logger.info("queue_batch_processed count=%d", processed)
    return {"processed": processed}


async def handle_scheduled(controller: Any, env: Any) -> dict[str, Any]:
    """Execute the Cloudflare Cron Trigger smoke/reconciliation hook (T-003)."""
    cron = str(getattr(controller, "cron", "unknown"))
    db = get_binding(env, "DB")
    d1_status = await check_d1_schema(db) if db is not None else {"bound": False, "ok": False}

    logger.info("cron_executed cron=%s d1_ok=%s", cron, d1_status["ok"])
    return {
        "cron": cron,
        "d1_ok": d1_status["ok"],
    }
