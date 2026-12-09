"""Acesso ao D1 para comércios, integrantes e sessões.

Tarefa 03-01 · FR-01, FR-02, NFR-06, D-008 · Teste: T-019.
Toda leitura de dado de comércio recebe `commerce_id` vindo da sessão e o usa
no WHERE; nenhuma função busca integrante só por ID.
Nunca passar None em bind: no Pyodide ele vira `undefined`, que o D1 rejeita.
"""

from __future__ import annotations

from typing import Any

try:
    from app.adapters.cloudflare import _to_python
except ImportError:
    from adapters.cloudflare import _to_python


def _js_list(items: list[Any]) -> Any:
    try:
        from pyodide.ffi import to_js
    except ImportError:
        return items
    return to_js(items)


async def _first(db: Any, sql: str, *params: Any) -> dict[str, Any] | None:
    row = await db.prepare(sql).bind(*params).first()
    return _to_python(row) or None


async def email_taken(db: Any, email: str) -> bool:
    row = await _first(db, "SELECT 1 AS found FROM members WHERE email = ? COLLATE NOCASE", email)
    return row is not None


async def create_commerce_with_owner(
    db: Any,
    *,
    commerce_id: str,
    commerce_name: str,
    member_id: str,
    owner_name: str,
    email: str,
    password_hash: str,
) -> bool:
    """Cria comércio e dono numa única transação (batch do D1)."""
    statements = [
        db.prepare("INSERT INTO commerces (id, name) VALUES (?, ?)").bind(
            commerce_id, commerce_name
        ),
        db.prepare(
            "INSERT INTO members (id, commerce_id, name, email, role, status, password_hash)"
            " VALUES (?, ?, ?, ?, 'owner', 'active', ?)"
        ).bind(member_id, commerce_id, owner_name, email, password_hash),
    ]
    try:
        await db.batch(_js_list(statements))
    except Exception as exc:
        # Só o e-mail repetido (corrida entre dois cadastros) vira conflito. A mensagem
        # é a do SQLite tanto no sqlite3 quanto no erro JS do D1. Qualquer outra falha
        # sobe e vira 500, sem se disfarçar de "e-mail já tem conta".
        message = str(exc)
        if "UNIQUE constraint failed" in message and "members.email" in message:
            return False
        raise
    return True


async def find_member_for_login(db: Any, email: str) -> dict[str, Any] | None:
    return await _first(
        db,
        "SELECT m.id, m.commerce_id, m.role, m.password_hash FROM members m"
        " JOIN commerces c ON c.id = m.commerce_id"
        " WHERE m.email = ? COLLATE NOCASE AND m.status = 'active' AND c.status = 'active'",
        email,
    )


async def create_session(
    db: Any, *, session_id: str, commerce_id: str, member_id: str, expires_at: str
) -> None:
    await db.prepare(
        "INSERT INTO sessions (id, commerce_id, member_id, expires_at) VALUES (?, ?, ?, ?)"
    ).bind(session_id, commerce_id, member_id, expires_at).run()


async def find_active_session(db: Any, session_id: str, now_iso: str) -> dict[str, Any] | None:
    return await _first(
        db,
        "SELECT s.commerce_id, s.member_id, m.role FROM sessions s"
        " JOIN members m ON m.commerce_id = s.commerce_id AND m.id = s.member_id"
        " JOIN commerces c ON c.id = s.commerce_id"
        " WHERE s.id = ? AND s.revoked_at IS NULL AND s.expires_at > ?"
        " AND m.status = 'active' AND c.status = 'active'",
        session_id,
        now_iso,
    )


async def revoke_session(db: Any, session_id: str, now_iso: str) -> None:
    await db.prepare(
        "UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL"
    ).bind(now_iso, session_id).run()


async def get_commerce(db: Any, commerce_id: str) -> dict[str, Any] | None:
    return await _first(db, "SELECT id, name, status FROM commerces WHERE id = ?", commerce_id)


async def get_member(db: Any, commerce_id: str, member_id: str) -> dict[str, Any] | None:
    # NFR-06: o comércio da sessão faz parte do filtro; ID de outro comércio = não encontrado.
    return await _first(
        db,
        "SELECT id, name, email, role, status FROM members WHERE commerce_id = ? AND id = ?",
        commerce_id,
        member_id,
    )
