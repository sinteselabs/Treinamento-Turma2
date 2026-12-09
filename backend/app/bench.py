"""Rotas de medição de CPU (EXPERIMENTO: branch exp/medicao-cpu-login, nunca integrar).

/bench/noop: rota vazia. /bench/py: hashlib.pbkdf2_hmac (não existe no Pyodide; dá 500 no workerd).
/bench/webcrypto: PBKDF2 nativo via crypto.subtle. Parâmetro ?it= define as iterações.
"""
import hashlib
from fastapi import APIRouter

router = APIRouter()
SALT = b"0123456789abcdef"


@router.get("/bench/noop")
async def noop():
    return {"ok": True}


@router.get("/bench/py")
async def py_hash(it: int = 600_000):
    d = hashlib.pbkdf2_hmac("sha256", b"senha-de-teste-123", SALT, it)
    return {"it": it, "len": len(d)}


@router.get("/bench/webcrypto")
async def webcrypto_hash(it: int = 600_000):
    from js import Object, crypto
    from pyodide.ffi import to_js

    def obj(d):
        return to_js(d, dict_converter=Object.fromEntries)

    key = await crypto.subtle.importKey(
        "raw", to_js(b"senha-de-teste-123"), "PBKDF2", False, to_js(["deriveBits"])
    )
    try:
        bits = await crypto.subtle.deriveBits(
            obj({"name": "PBKDF2", "hash": "SHA-256", "salt": to_js(SALT), "iterations": it}),
            key,
            256,
        )
    except Exception as exc:  # noqa: BLE001
        return {"it": it, "erro": str(exc)[:300]}
    return {"it": it, "len": bits.byteLength}
