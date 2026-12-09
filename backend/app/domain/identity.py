"""Identidade: senha, token de sessão e ator autenticado.

Tarefa 03-01 · FR-01, FR-02, NFR-06, D-008 · Teste: T-019.
Regras puras, sem acesso a banco ou HTTP, para poderem ser testadas isoladas.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from functools import cache

# D-008: PBKDF2-HMAC-SHA256; 600 mil iterações segue a recomendação OWASP para
# SHA-256. O número fica gravado no hash, então pode mudar sem invalidar senhas.
PBKDF2_ALGORITHM = "pbkdf2_sha256"
PBKDF2_ITERATIONS = 600_000
SALT_BYTES = 16
PASSWORD_MIN_LENGTH = 10
PASSWORD_MAX_LENGTH = 128  # limita o custo de hash de entradas enormes
SESSION_TTL = timedelta(hours=12)  # expiração absoluta, sem renovação
ISO_FORMAT = "%Y-%m-%dT%H:%M:%SZ"


@dataclass(frozen=True)
class Actor:
    """Pessoa autenticada e o comércio da sessão (FR-02: nunca do navegador)."""

    member_id: str
    commerce_id: str
    role: str


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def hash_password(password: str, *, iterations: int | None = None) -> str:
    rounds = iterations or PBKDF2_ITERATIONS
    salt = secrets.token_bytes(SALT_BYTES)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, rounds)
    return f"{PBKDF2_ALGORITHM}${rounds}${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str | None) -> bool:
    try:
        algorithm, rounds, salt, expected = (stored or "").split("$")
        if algorithm != PBKDF2_ALGORITHM:
            return False
        candidate = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), _unb64(salt), int(rounds)
        )
        return hmac.compare_digest(candidate, _unb64(expected))
    except ValueError:
        return False


@cache
def _dummy_hash(iterations: int) -> str:
    return hash_password("mesa10-dummy-password", iterations=iterations)


def spend_password_check(password: str) -> None:
    """Gasta o mesmo tempo de uma verificação real quando o e-mail não existe,
    para o tempo de resposta não revelar quais e-mails têm conta."""
    verify_password(password, _dummy_hash(PBKDF2_ITERATIONS))


def password_problem(password: str) -> str | None:
    if len(password) < PASSWORD_MIN_LENGTH:
        return f"A senha precisa ter pelo menos {PASSWORD_MIN_LENGTH} caracteres."
    if len(password) > PASSWORD_MAX_LENGTH:
        return f"A senha pode ter no máximo {PASSWORD_MAX_LENGTH} caracteres."
    return None


def normalize_email(email: str) -> str | None:
    value = email.strip().lower()
    local, _, domain = value.partition("@")
    if not local or "." not in domain or " " in value or len(value) > 254:
        return None
    return value


def new_id() -> str:
    return uuid.uuid4().hex


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def session_id_for(token: str) -> str:
    """O banco guarda só o SHA-256 do token (D-008)."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def to_iso(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).strftime(ISO_FORMAT)


def session_expires_at(now: datetime) -> str:
    return to_iso(now + SESSION_TTL)
