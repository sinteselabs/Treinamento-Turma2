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

# D-008: PBKDF2-HMAC-SHA256; 600 mil iterações segue a recomendação OWASP para
# SHA-256. O número fica gravado no hash, então pode mudar sem invalidar senhas.
# Custo medido no workerd local: ~400 ms de CPU por hash, acima dos 10 ms do
# Workers Free; publicar exige plano pago ou outra decisão (D-005, D-008).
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


async def pbkdf2_sha256(password: bytes, salt: bytes, iterations: int) -> bytes:
    """PBKDF2-HMAC-SHA256 com 32 bytes de saída, igual nos dois runtimes (D-008).

    No Pyodide (Cloudflare Workers) `hashlib.pbkdf2_hmac` não existe; usa-se o
    WebCrypto nativo (`crypto.subtle`). No CPython (pytest, uvicorn) usa-se hashlib.
    O caminho WebCrypto não roda no pytest; foi provado com `pywrangler dev`.
    """
    try:
        import js
        from pyodide.ffi import to_js
    except ImportError:
        return hashlib.pbkdf2_hmac("sha256", password, salt, iterations)
    subtle = js.crypto.subtle
    key = await subtle.importKey("raw", to_js(password), "PBKDF2", False, to_js(["deriveBits"]))
    params = to_js(
        {"name": "PBKDF2", "hash": "SHA-256", "salt": to_js(salt), "iterations": iterations},
        dict_converter=js.Object.fromEntries,
    )
    bits = await subtle.deriveBits(params, key, 256)
    return js.Uint8Array.new(bits).to_bytes()


async def hash_password(password: str, *, iterations: int | None = None) -> str:
    rounds = iterations or PBKDF2_ITERATIONS
    salt = secrets.token_bytes(SALT_BYTES)
    digest = await pbkdf2_sha256(password.encode("utf-8"), salt, rounds)
    return f"{PBKDF2_ALGORITHM}${rounds}${_b64(salt)}${_b64(digest)}"


async def verify_password(password: str, stored: str | None) -> bool:
    try:
        algorithm, rounds, salt, expected = (stored or "").split("$")
        if algorithm != PBKDF2_ALGORITHM:
            return False
        candidate = await pbkdf2_sha256(password.encode("utf-8"), _unb64(salt), int(rounds))
        return hmac.compare_digest(candidate, _unb64(expected))
    except ValueError:
        return False


# Hash de uma senha descartável, pré-calculado para o custo padrão: sem ele, o
# primeiro login com e-mail inexistente custaria dois hashes (visto no workerd).
_dummy_hashes: dict[int, str] = {
    600_000: "pbkdf2_sha256$600000$1ZANQoVKjcRwTFG3Z5HzQw$V2DDd2QZvhX2Bvhv0qWiZKoG4GXG2XqBeq9nklrWqp4",
}


async def spend_password_check(password: str) -> None:
    """Gasta o mesmo tempo de uma verificação real quando o e-mail não existe,
    para o tempo de resposta não revelar quais e-mails têm conta."""
    rounds = PBKDF2_ITERATIONS
    if rounds not in _dummy_hashes:
        _dummy_hashes[rounds] = await hash_password("mesa10-dummy-password", iterations=rounds)
    await verify_password(password, _dummy_hashes[rounds])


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
