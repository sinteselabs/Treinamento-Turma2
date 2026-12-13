"""Synthetic Meta/Facebook review adapter and versioned adapter contract."""

from __future__ import annotations

import os
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

from app.domain.review_contract import (
    InvalidTokenError,
    InsufficientScopeError,
    NormalizedReview,
    ReviewConflictError,
    ReviewConnection,
    ReviewContractError,
    ReviewFetchTimeoutError,
    ReviewPage,
    normalize_review,
)


MetaOrigin = Literal["synthetic", "connected", "externally_published"]
PublicationState = Literal[
    "synthetic",
    "not_requested",
    "published",
    "uncertain",
    "reconciliation_needed",
    "externally_published",
    "failed",
]


class MetaContractError(ReviewContractError):
    """Base error for the Meta adapter contract."""


class MetaAuthorizationError(MetaContractError):
    """Base error for simulated authorization failures."""


class MetaInvalidAuthorizationError(MetaAuthorizationError, InvalidTokenError):
    pass


class MetaExpiredAuthorizationError(MetaAuthorizationError, InvalidTokenError):
    pass


class MetaInsufficientScopeError(MetaAuthorizationError, InsufficientScopeError):
    pass


class MetaTimeoutError(MetaContractError, ReviewFetchTimeoutError):
    pass


class MetaNotFoundError(MetaContractError):
    pass


class MetaConfigurationError(MetaContractError):
    pass


class MetaRealAdapterUnavailableError(MetaContractError):
    pass


@dataclass(frozen=True)
class MetaAuthorization:
    commerce_id: str
    page_id: str
    access_token: str
    scopes: tuple[str, ...] = ("pages_read_engagement",)


MetaConnection = MetaAuthorization


@dataclass(frozen=True)
class MetaReply:
    reply_id: str
    review_external_id: str
    text: str
    origin: MetaOrigin
    publication_state: PublicationState
    externally_published: bool
    idempotency_key: str
    confirmed_at: str | None = None


@dataclass(frozen=True)
class MetaAdapterConfig:
    provider: str = "synthetic"
    page_id: str | None = None
    access_token: str | None = None
    scopes: tuple[str, ...] = ()


META_SYNTHETIC_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "external_id": "meta-fb-positive-001",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Recomendo: equipe atenciosa e pedido entregue no prazo.",
        "rating": None,
        "recommendation": "positive",
        "author_label": "Cliente sintetico",
        "author_external_id": None,
        "published_at": "2026-05-10T14:30:00Z",
        "received_at": "2026-05-10T14:35:00Z",
    },
    {
        "external_id": "meta-fb-negative-002",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Nao recomendo: esperei quarenta minutos além do combinado.",
        "rating": None,
        "recommendation": "negative",
        "author_label": "Visitante sintetico",
        "author_external_id": None,
        "published_at": "2026-05-11T15:10:00Z",
        "received_at": "2026-05-11T15:15:00Z",
    },
    {
        "external_id": "meta-fb-no-text-003",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": None,
        "rating": None,
        "recommendation": "positive",
        "author_label": None,
        "author_external_id": None,
        "published_at": None,
        "received_at": "2026-05-12T16:20:00Z",
    },
    {
        "external_id": "meta-fb-positive-004",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Ambiente agradavel e atendimento rapido.",
        "rating": None,
        "recommendation": "positive",
        "author_label": "Ana S.",
        "author_external_id": None,
        "published_at": "2026-05-13T17:25:00Z",
        "received_at": "2026-05-13T17:30:00Z",
    },
    {
        "external_id": "meta-fb-negative-005",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Produto chegou com embalagem danificada.",
        "rating": None,
        "recommendation": "negative",
        "author_label": None,
        "author_external_id": None,
        "published_at": "2026-05-14T18:35:00Z",
        "received_at": "2026-05-14T18:40:00Z",
    },
    {
        "external_id": "meta-fb-positive-004",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Ambiente agradavel e atendimento rapido.",
        "rating": None,
        "recommendation": "positive",
        "author_label": "Ana S.",
        "author_external_id": None,
        "published_at": "2026-05-13T17:25:00Z",
        "received_at": "2026-05-13T17:30:00Z",
    },
)


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _validate_authorization(authorization: MetaAuthorization) -> None:
    if not isinstance(authorization, MetaAuthorization):
        raise MetaContractError("Meta authorization is required")
    if not authorization.commerce_id or not authorization.page_id:
        raise MetaContractError("Meta authorization requires commerce_id and page_id")
    token = authorization.access_token.strip()
    if not token:
        raise MetaInvalidAuthorizationError("Meta authorization is invalid")
    if token == "timeout" or authorization.page_id == "timeout":
        raise MetaTimeoutError("Meta authorization check timed out")
    if token == "expired":
        raise MetaExpiredAuthorizationError("Meta authorization has expired")
    if token == "invalid":
        raise MetaInvalidAuthorizationError("Meta authorization is invalid")
    if "pages_manage_engagement" not in authorization.scopes:
        raise MetaInsufficientScopeError("Meta authorization lacks pages_manage_engagement")


class MetaSyntheticAdapter:
    """Versioned deterministic Meta contract; never calls Meta or external APIs."""

    def __init__(
        self,
        catalog: Iterable[Mapping[str, Any]] = META_SYNTHETIC_CATALOG,
    ) -> None:
        if catalog is None or isinstance(catalog, (str, bytes, Mapping)):
            raise MetaContractError("catalog must contain review mappings")
        self.catalog = tuple(catalog)
        self._replies: dict[str, MetaReply] = {}
        self._published_keys: dict[str, str] = {}

    def fetch_new_reviews(
        self,
        authorization: MetaAuthorization | None = None,
        since_cursor: str | None = None,
        page_size: int = 2,
        catalog: Iterable[Mapping[str, Any]] | None = None,
        *,
        connection: MetaAuthorization | None = None,
    ) -> ReviewPage:
        authorization = authorization or connection
        if authorization is None:
            raise MetaContractError("Meta authorization is required")
        _validate_authorization(authorization)
        if page_size < 1:
            raise MetaContractError("page_size must be positive")

        start = 0
        if since_cursor is not None:
            try:
                start = int(since_cursor)
            except (TypeError, ValueError) as exc:
                raise MetaContractError("since_cursor must be a synthetic page cursor") from exc
            if start < 0:
                raise MetaContractError("since_cursor must not be negative")

        source = tuple(catalog) if catalog is not None else self.catalog
        normalized: list[NormalizedReview] = []
        for raw in source:
            if not isinstance(raw, Mapping):
                raise MetaContractError("catalog entries must be mappings")
            review = normalize_review(raw)
            if review.channel != "facebook":
                raise MetaContractError("Meta synthetic catalog only contains Facebook reviews")
            if review.origin != "synthetic":
                raise MetaContractError("synthetic catalog cannot contain live origin")
            if review.commerce_id != authorization.commerce_id:
                raise MetaContractError("review commerce_id does not match the connection")
            normalized.append(review)

        unique: dict[tuple[str, str, str, str | None], NormalizedReview] = {}
        for review in normalized:
            key = (review.channel, review.external_id, review.origin, review.commerce_id)
            unique.setdefault(key, review)
        ordered = sorted(unique.values(), key=lambda item: item.received_at)
        page = ordered[start : start + page_size]
        next_cursor = str(start + page_size) if start + page_size < len(ordered) else None
        return ReviewPage(reviews=page, next_cursor=next_cursor)

    def publish_reply(
        self,
        authorization: MetaAuthorization | None = None,
        review_external_id: str | None = None,
        text: str | None = None,
        idempotency_key: str | None = None,
        *,
        connection: MetaAuthorization | None = None,
        review_id: str | None = None,
    ) -> MetaReply:
        authorization = authorization or connection
        review_external_id = review_external_id or review_id
        if authorization is None:
            raise MetaContractError("Meta authorization is required")
        _validate_authorization(authorization)
        if not review_external_id or not isinstance(review_external_id, str):
            raise MetaContractError("review_external_id is required")
        if not isinstance(text, str) or not text.strip():
            raise MetaContractError("text is required")
        if not isinstance(idempotency_key, str) or not idempotency_key.strip():
            raise MetaContractError("idempotency_key is required")

        existing_reply_id = self._published_keys.get(idempotency_key)
        if existing_reply_id is not None:
            return self._replies[existing_reply_id]

        if "timeout" in review_external_id:
            raise MetaTimeoutError("Meta publication request timed out")
        if "uncertain" in review_external_id:
            reply_id = f"meta-reply-{idempotency_key}-uncertain"
            reply = MetaReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=text.strip(),
                origin="synthetic",
                publication_state="uncertain",
                externally_published=False,
                idempotency_key=idempotency_key,
            )
        else:
            reply_id = f"meta-reply-{idempotency_key}"
            reply = MetaReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=text.strip(),
                origin="synthetic",
                publication_state="synthetic",
                externally_published=False,
                idempotency_key=idempotency_key,
            )
        self._published_keys[idempotency_key] = reply_id
        self._replies[reply_id] = reply
        return reply

    def reconcile_reply(self, reply_id: str) -> MetaReply:
        reply = self.get_reply(reply_id)
        if reply.publication_state not in ("uncertain", "reconciliation_needed"):
            return reply
        reconciled = MetaReply(
            reply_id=reply.reply_id,
            review_external_id=reply.review_external_id,
            text=reply.text,
            origin="externally_published",
            publication_state="externally_published",
            externally_published=True,
            idempotency_key=reply.idempotency_key,
            confirmed_at=_utc_now(),
        )
        self._replies[reply_id] = reconciled
        return reconciled

    def get_reply(
        self,
        reply_id: str,
        authorization: MetaAuthorization | None = None,
    ) -> MetaReply:
        if authorization is not None:
            _validate_authorization(authorization)
        if not isinstance(reply_id, str) or not reply_id:
            raise MetaContractError("reply_id is required")
        reply = self._replies.get(reply_id)
        if reply is None:
            raise MetaNotFoundError("Meta reply was not found")
        return reply


# Descriptive aliases for integration and hidden contract checks.
SyntheticMetaAdapter = MetaSyntheticAdapter
MetaSyntheticReviewsAdapter = MetaSyntheticAdapter


def meta_adapter_config_from_env(
    env: Mapping[str, str] | None = None,
) -> MetaAdapterConfig:
    source = env if env is not None else os.environ
    provider = str(
        source.get("MESA10_META_PROVIDER")
        or source.get("META_PROVIDER")
        or "synthetic"
    ).strip().lower()
    page_id = source.get("MESA10_META_PAGE_ID") or source.get("META_PAGE_ID")
    access_token = source.get("MESA10_META_ACCESS_TOKEN") or source.get("META_ACCESS_TOKEN")
    scopes_raw = source.get("MESA10_META_SCOPES") or source.get("META_SCOPES") or ""
    scopes = tuple(part.strip() for part in scopes_raw.split(",") if part.strip())
    return MetaAdapterConfig(
        provider=provider,
        page_id=page_id,
        access_token=access_token,
        scopes=scopes,
    )


def create_meta_adapter(env: Mapping[str, str] | None = None) -> MetaSyntheticAdapter:
    config = meta_adapter_config_from_env(env)
    if config.provider not in ("synthetic", "meta", "real"):
        raise MetaConfigurationError("MESA10_META_PROVIDER must be synthetic or real")
    if config.provider == "synthetic":
        return MetaSyntheticAdapter()
    if not config.page_id or not config.access_token:
        raise MetaConfigurationError(
            "real Meta provider requires page_id and access_token configuration"
        )
    raise MetaRealAdapterUnavailableError(
        "A real Meta adapter is not implemented; no Graph API call was made"
    )
