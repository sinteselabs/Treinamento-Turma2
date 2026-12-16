"""Synthetic Meta/Facebook review adapter and versioned adapter contract."""

from __future__ import annotations

import base64
import hashlib
import json
import os
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal, Protocol, runtime_checkable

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
    normalize_timestamp,
)
from app.adapters.synthetic_reviews import deduplicate_reviews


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
CONTRACT_VERSION = "1.0"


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
    def __init__(self, message: str, reply_id: str | None = None) -> None:
        super().__init__(message)
        self.reply_id = reply_id


class MetaRateLimitError(MetaContractError):
    """Simulated HTTP 429 from a provider."""


class MetaTransientError(MetaContractError):
    """Simulated provider-side 5xx failure."""


class MetaNotFoundError(MetaContractError):
    pass


class MetaConfigurationError(MetaContractError):
    pass


class MetaRealAdapterUnavailableError(MetaContractError):
    pass


@runtime_checkable
class MetaReviewAdapterV1(Protocol):
    """Stable boundary for synthetic and future real Meta adapters (v1)."""

    def fetch_new_reviews(
        self,
        authorization: "MetaAuthorization",
        since_cursor: str | None = None,
        page_size: int = 2,
    ) -> ReviewPage: ...

    def publish_reply(
        self,
        authorization: "MetaAuthorization",
        review_external_id: str,
        text: str,
        idempotency_key: str,
    ) -> "MetaReply": ...

    def get_reply(
        self, reply_id: str, authorization: "MetaAuthorization"
    ) -> "MetaReply": ...


@dataclass(frozen=True)
class MetaAuthorization:
    commerce_id: str
    page_id: str
    access_token: str = field(repr=False)
    scopes: tuple[str, ...] = ("pages_read_user_content",)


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
    access_token: str | None = field(default=None, repr=False)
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
        "author_label": "Visitante sintetico 4",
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
        "author_label": "Visitante sintetico 4",
        "author_external_id": None,
        "published_at": "2026-05-13T17:25:00Z",
        "received_at": "2026-05-13T17:30:00Z",
    },
)


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _validate_authorization(
    authorization: MetaAuthorization, required_scope: str
) -> None:
    if not isinstance(authorization, MetaAuthorization):
        raise MetaContractError("Meta authorization is required")
    if (
        not isinstance(authorization.commerce_id, str)
        or not authorization.commerce_id.strip()
        or not isinstance(authorization.page_id, str)
        or not authorization.page_id.strip()
    ):
        raise MetaContractError("Meta authorization requires commerce_id and page_id")
    if not isinstance(authorization.access_token, str):
        raise MetaInvalidAuthorizationError("Meta authorization is invalid")
    token = authorization.access_token.strip()
    if not token:
        raise MetaInvalidAuthorizationError("Meta authorization is invalid")
    if not isinstance(authorization.scopes, (tuple, list)) or any(
        not isinstance(scope, str) for scope in authorization.scopes
    ):
        raise MetaContractError("Meta authorization scopes must be strings")
    if token == "timeout" or authorization.page_id == "timeout":
        raise MetaTimeoutError("Meta authorization check timed out")
    if token == "expired":
        raise MetaExpiredAuthorizationError("Meta authorization has expired")
    if token == "invalid":
        raise MetaInvalidAuthorizationError("Meta authorization is invalid")
    if required_scope not in authorization.scopes:
        raise MetaInsufficientScopeError(f"Meta authorization lacks {required_scope}")


def _timestamp_value(value: str) -> datetime:
    normalized = normalize_timestamp(value)
    if normalized is None:
        raise MetaContractError("timestamp is required")
    return datetime.fromisoformat(normalized.replace("Z", "+00:00"))


def _encode_cursor(review: NormalizedReview) -> str:
    raw = json.dumps(
        [review.received_at, review.external_id], separators=(",", ":")
    ).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _decode_cursor(cursor: str) -> tuple[datetime, str]:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        received_at, external_id = json.loads(
            base64.urlsafe_b64decode(padded.encode("ascii"))
        )
        if not isinstance(received_at, str) or not isinstance(external_id, str):
            raise ValueError
        return _timestamp_value(received_at), external_id
    except (ValueError, TypeError, UnicodeError, json.JSONDecodeError) as exc:
        raise MetaContractError("since_cursor must be a valid Meta cursor") from exc


class MetaSyntheticAdapter:
    """Version 1 deterministic Meta adapter; never calls external APIs."""

    def __init__(
        self,
        catalog: Iterable[Mapping[str, Any]] = META_SYNTHETIC_CATALOG,
        *,
        publication_outcomes: Mapping[str, str] | None = None,
        operation_failures: Mapping[str, str] | None = None,
    ) -> None:
        if catalog is None or isinstance(catalog, (str, bytes, Mapping)):
            raise MetaContractError("catalog must contain review mappings")
        try:
            self.catalog = tuple(catalog)
        except TypeError as exc:
            raise MetaContractError("catalog must contain review mappings") from exc
        if publication_outcomes is not None and not isinstance(publication_outcomes, Mapping):
            raise MetaContractError("publication_outcomes must be a mapping")
        if operation_failures is not None and not isinstance(operation_failures, Mapping):
            raise MetaContractError("operation_failures must be a mapping")
        self.publication_outcomes = dict(publication_outcomes or {})
        self.operation_failures = dict(operation_failures or {})
        if any(
            not isinstance(key, str) or not key.strip()
            for key in (*self.publication_outcomes, *self.operation_failures)
        ):
            raise MetaContractError("scenario keys must be non-empty strings")
        allowed_outcomes = {
            "confirmed", "uncertain", "timeout_after_write", "timeout_before_write"
        }
        if any(outcome not in allowed_outcomes for outcome in self.publication_outcomes.values()):
            raise MetaContractError("unsupported synthetic publication outcome")
        allowed_failures = {"rate_limit", "server_error"}
        if any(failure not in allowed_failures for failure in self.operation_failures.values()):
            raise MetaContractError("unsupported synthetic operation failure")
        self._replies: dict[str, MetaReply] = {}
        self._reply_scopes: dict[str, tuple[str, str]] = {}
        self._idempotency: dict[tuple[str, str, str], tuple[str, str]] = {}

    def _raise_simulated_failure(self, operation: str) -> None:
        failure = self.operation_failures.get(operation)
        if failure == "rate_limit":
            raise MetaRateLimitError("Meta provider rate limit (HTTP 429)")
        if failure == "server_error":
            raise MetaTransientError("Meta provider temporary failure (HTTP 5xx)")

    def _catalog_reviews(self, commerce_id: str) -> list[NormalizedReview]:
        normalized: list[NormalizedReview] = []
        for raw in self.catalog:
            if not isinstance(raw, Mapping):
                raise MetaContractError("catalog entries must be mappings")
            review = normalize_review(raw)
            if review.channel != "facebook":
                raise MetaContractError("Meta synthetic catalog only contains Facebook reviews")
            if review.origin != "synthetic":
                raise MetaContractError("synthetic catalog cannot contain live origin")
            if review.commerce_id != commerce_id:
                continue
            normalized.append(review)
        return deduplicate_reviews(normalized)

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
        _validate_authorization(authorization, "pages_read_user_content")
        self._raise_simulated_failure("fetch")
        if isinstance(page_size, bool) or not isinstance(page_size, int) or page_size < 1:
            raise MetaContractError("page_size must be positive")
        if since_cursor is not None and not isinstance(since_cursor, str):
            raise MetaContractError("since_cursor must be a string or null")
        source = self.catalog if catalog is None else catalog
        try:
            raw_items = tuple(source)
        except TypeError as exc:
            raise MetaContractError("catalog must contain review mappings") from exc
        scoped_catalog = MetaSyntheticAdapter(raw_items)
        ordered = scoped_catalog._catalog_reviews(authorization.commerce_id)
        ordered.sort(key=lambda item: (_timestamp_value(item.received_at), item.external_id))
        cursor_key = _decode_cursor(since_cursor) if since_cursor is not None else None
        candidates = [
            review for review in ordered
            if cursor_key is None
            or (_timestamp_value(review.received_at), review.external_id) > cursor_key
        ]
        page = candidates[:page_size]
        next_cursor = _encode_cursor(page[-1]) if page else (
            since_cursor if since_cursor is not None else None
        )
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
        _validate_authorization(authorization, "pages_manage_engagement")
        self._raise_simulated_failure("publish")
        if not isinstance(review_external_id, str) or not review_external_id.strip():
            raise MetaContractError("review_external_id is required")
        review_external_id = review_external_id.strip()
        if not isinstance(text, str) or not text.strip():
            raise MetaContractError("text is required")
        if not isinstance(idempotency_key, str) or not idempotency_key.strip():
            raise MetaContractError("idempotency_key is required")
        idempotency_key = idempotency_key.strip()

        known_reviews = {
            review.external_id for review in self._catalog_reviews(authorization.commerce_id)
        }
        if review_external_id not in known_reviews:
            raise MetaNotFoundError("Meta review was not found for this commerce")

        scope = (authorization.commerce_id, authorization.page_id, idempotency_key)
        request_signature = f"{review_external_id}\0{text.strip()}"
        existing = self._idempotency.get(scope)
        if existing is not None:
            existing_signature, existing_reply_id = existing
            if existing_signature != request_signature:
                raise ReviewConflictError("idempotency key was reused for a different reply")
            existing_reply = self._replies[existing_reply_id]
            if existing_reply.publication_state in ("uncertain", "reconciliation_needed"):
                raise MetaTimeoutError(
                    "previous Meta publication requires reconciliation",
                    reply_id=existing_reply_id,
                )
            return existing_reply

        outcome = self.publication_outcomes.get(idempotency_key, "confirmed")
        reply_digest = hashlib.sha256("\0".join(scope).encode("utf-8")).hexdigest()[:20]
        reply_id = f"meta-reply-{reply_digest}"
        state: PublicationState = "synthetic"
        if outcome == "uncertain":
            state = "uncertain"
        elif outcome in ("timeout_after_write", "timeout_before_write"):
            state = "reconciliation_needed"
        reply = MetaReply(
            reply_id=reply_id,
            review_external_id=review_external_id,
            text=text.strip(),
            origin="synthetic",
            publication_state=state,
            externally_published=False,
            idempotency_key=idempotency_key,
        )
        self._idempotency[scope] = (request_signature, reply_id)
        self._reply_scopes[reply_id] = (authorization.commerce_id, authorization.page_id)
        self._replies[reply_id] = reply
        if outcome in ("timeout_after_write", "timeout_before_write"):
            raise MetaTimeoutError("Meta publication timed out; reconciliation is required", reply_id)
        return reply

    def reconcile_reply(
        self,
        reply_id: str,
        authorization: MetaAuthorization,
        *,
        confirmed: bool,
    ) -> MetaReply:
        if not isinstance(confirmed, bool):
            raise MetaContractError("confirmed must be a boolean")
        reply = self.get_reply(reply_id, authorization)
        if reply.publication_state not in ("uncertain", "reconciliation_needed"):
            return reply
        reconciled = MetaReply(
            reply_id=reply.reply_id,
            review_external_id=reply.review_external_id,
            text=reply.text,
            origin="synthetic",
            publication_state="synthetic" if confirmed else "failed",
            externally_published=False,
            idempotency_key=reply.idempotency_key,
            confirmed_at=_utc_now(),
        )
        self._replies[reply_id] = reconciled
        return reconciled

    def get_reply(
        self,
        reply_id: str,
        authorization: MetaAuthorization,
    ) -> MetaReply:
        _validate_authorization(authorization, "pages_read_user_content")
        if not isinstance(reply_id, str) or not reply_id:
            raise MetaContractError("reply_id is required")
        reply = self._replies.get(reply_id)
        if reply is None:
            raise MetaNotFoundError("Meta reply was not found")
        if self._reply_scopes[reply_id] != (
            authorization.commerce_id, authorization.page_id
        ):
            raise MetaNotFoundError("Meta reply was not found for this connection")
        return reply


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


def create_meta_adapter(env: Mapping[str, str] | None = None) -> MetaReviewAdapterV1:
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
