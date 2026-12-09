"""Rotas de cadastro, login, logout e sessão, e o guarda `require_actor`.

Tarefa 03-01 · FR-01, FR-02, NFR-06, D-008 · Teste: T-019.
Toda rota fora de PUBLIC_PATHS depende de `require_actor`; o comércio vem só
da sessão. tests/test_identity_sessions.py confere isso em todas as rotas.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

try:
    from app.adapters import d1_identity as store
    from app.adapters.cloudflare import get_binding
    from app.domain import identity
except ImportError:
    from adapters import d1_identity as store
    from adapters.cloudflare import get_binding
    from domain import identity

SESSION_COOKIE = "mesa10_session"
PUBLIC_PATHS = frozenset({"/auth/signup", "/auth/login", "/auth/logout"})
_INVALID_SESSION = "Sessão inválida ou expirada."
_INVALID_LOGIN = "E-mail ou senha incorretos."

router = APIRouter()


class SignupIn(BaseModel):
    commerce_name: str = Field(min_length=1, max_length=120)
    owner_name: str = Field(min_length=1, max_length=120)
    email: str = Field(max_length=254)
    password: str


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=identity.PASSWORD_MAX_LENGTH)


def get_now() -> datetime:
    return datetime.now(timezone.utc)


def get_db(request: Request) -> Any:
    db = get_binding(request.scope.get("env"), "DB")
    if db is None:
        raise HTTPException(status_code=503, detail="Banco de dados indisponível.")
    return db


async def require_actor(
    request: Request, db: Any = Depends(get_db), now: datetime = Depends(get_now)
) -> identity.Actor:
    token = request.cookies.get(SESSION_COOKIE)
    row = None
    if token:
        row = await store.find_active_session(
            db, identity.session_id_for(token), identity.to_iso(now)
        )
    if row is None:
        raise HTTPException(status_code=401, detail=_INVALID_SESSION)
    return identity.Actor(
        member_id=row["member_id"], commerce_id=row["commerce_id"], role=row["role"]
    )


async def _open_session(
    db: Any, response: Response, *, commerce_id: str, member_id: str, now: datetime
) -> None:
    token = identity.new_session_token()
    await store.create_session(
        db,
        session_id=identity.session_id_for(token),
        commerce_id=commerce_id,
        member_id=member_id,
        expires_at=identity.session_expires_at(now),
    )
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(identity.SESSION_TTL.total_seconds()),
        httponly=True,
        secure=True,
        samesite="lax",
        path="/",
    )


async def _session_body(db: Any, actor: identity.Actor) -> dict[str, Any]:
    commerce = await store.get_commerce(db, actor.commerce_id)
    member = await store.get_member(db, actor.commerce_id, actor.member_id)
    return {
        "commerce": {"id": commerce["id"], "name": commerce["name"]},
        "member": member,
    }


@router.post("/auth/signup", status_code=201)
async def signup(
    body: SignupIn, response: Response, db: Any = Depends(get_db), now: datetime = Depends(get_now)
) -> dict[str, Any]:
    """FR-01: cria comércio e conta do dono e já abre a sessão."""
    if not body.commerce_name.strip() or not body.owner_name.strip():
        raise HTTPException(status_code=422, detail="Informe o nome do comércio e o seu nome.")
    email = identity.normalize_email(body.email)
    if email is None:
        raise HTTPException(status_code=422, detail="Informe um e-mail válido.")
    problem = identity.password_problem(body.password)
    if problem:
        raise HTTPException(status_code=422, detail=problem)
    if await store.email_taken(db, email):
        raise HTTPException(status_code=409, detail="Este e-mail já tem conta.")

    commerce_id, member_id = identity.new_id(), identity.new_id()
    created = await store.create_commerce_with_owner(
        db,
        commerce_id=commerce_id,
        commerce_name=body.commerce_name.strip(),
        member_id=member_id,
        owner_name=body.owner_name.strip(),
        email=email,
        password_hash=await identity.hash_password(body.password),
    )
    if not created:
        raise HTTPException(status_code=409, detail="Este e-mail já tem conta.")
    await _open_session(db, response, commerce_id=commerce_id, member_id=member_id, now=now)
    return await _session_body(db, identity.Actor(member_id, commerce_id, "owner"))


@router.post("/auth/login")
async def login(
    body: LoginIn, response: Response, db: Any = Depends(get_db), now: datetime = Depends(get_now)
) -> dict[str, Any]:
    """FR-01: mesma resposta para e-mail inexistente e senha errada."""
    email = identity.normalize_email(body.email) or ""
    member = await store.find_member_for_login(db, email) if email else None
    if member is None:
        await identity.spend_password_check(body.password)
        raise HTTPException(status_code=401, detail=_INVALID_LOGIN)
    if not await identity.verify_password(body.password, member["password_hash"]):
        raise HTTPException(status_code=401, detail=_INVALID_LOGIN)
    await _open_session(
        db, response, commerce_id=member["commerce_id"], member_id=member["id"], now=now
    )
    return await _session_body(db, identity.Actor(member["id"], member["commerce_id"], member["role"]))


@router.post("/auth/logout", status_code=204)
async def logout(
    request: Request, db: Any = Depends(get_db), now: datetime = Depends(get_now)
) -> Response:
    """FR-01: revoga a sessão no banco e apaga o cookie; idempotente."""
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        await store.revoke_session(db, identity.session_id_for(token), identity.to_iso(now))
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    return response


@router.get("/auth/session")
async def current_session(
    actor: identity.Actor = Depends(require_actor), db: Any = Depends(get_db)
) -> dict[str, Any]:
    return await _session_body(db, actor)


@router.get("/members/{member_id}")
async def read_member(
    member_id: str, actor: identity.Actor = Depends(require_actor), db: Any = Depends(get_db)
) -> dict[str, Any]:
    """NFR-06: integrante de outro comércio responde 404, igual a inexistente."""
    member = await store.get_member(db, actor.commerce_id, member_id)
    if member is None:
        raise HTTPException(status_code=404, detail="Integrante não encontrado.")
    return member
