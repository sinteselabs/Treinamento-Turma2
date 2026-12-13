from collections.abc import Iterable, Mapping
from datetime import datetime, timezone
from typing import Any

from app.domain.review_contract import (
    NormalizedReview,
    ReviewConflictError,
    ReviewConnection,
    ReviewContractError,
    ReviewPage,
    normalize_review,
    normalize_timestamp,
)


SYNTHETIC_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "external_id": "google-synthetic-001",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Atendimento sintetico cordial e ambiente acolhedor.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintetico A",
        "author_external_id": None,
        "published_at": "2026-01-10T14:30:00Z",
        "received_at": "2026-01-10T14:35:00Z",
    },
    {
        "external_id": "google-synthetic-002",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Experiencia sintetica satisfatoria, com tempo de espera curto.",
        "rating": 4,
        "recommendation": None,
        "author_label": "Cliente sintetico B",
        "author_external_id": None,
        "published_at": "2026-02-11T16:20:00Z",
        "received_at": "2026-02-11T16:25:00Z",
    },
    {
        "external_id": "facebook-synthetic-001",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Recomendacao sintetica positiva pela qualidade do atendimento.",
        "rating": None,
        "recommendation": "positive",
        "author_label": "Autor sintetico C",
        "author_external_id": None,
        "published_at": "2026-03-12T18:10:00Z",
        "received_at": "2026-03-12T18:15:00Z",
    },
    {
        "external_id": "facebook-synthetic-002",
        "channel": "facebook",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Recomendacao sintetica negativa sobre o tempo de espera.",
        "rating": None,
        "recommendation": "negative",
        "author_label": "Autor sintetico D",
        "author_external_id": None,
        "published_at": "2026-04-13T11:40:00Z",
        "received_at": "2026-04-13T11:45:00Z",
    },
)


def _timestamp_value(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _review_version(
    review: NormalizedReview,
) -> tuple[datetime, tuple[bool, datetime], str, int, str]:
    published_at = (
        _timestamp_value(review.published_at)
        if review.published_at
        else datetime.min.replace(tzinfo=timezone.utc)
    )
    return (
        _timestamp_value(review.received_at),
        (review.published_at is not None, published_at),
        review.text or "",
        review.rating if review.rating is not None else -1,
        review.recommendation or "",
    )


def _author_signature(review: NormalizedReview) -> tuple[str | None, str | None]:
    return review.author_label, review.author_external_id


def deduplicate_reviews(
    reviews: Iterable[NormalizedReview],
) -> list[NormalizedReview]:
    unique: dict[tuple[str, str, str, str | None], NormalizedReview] = {}
    for review in reviews:
        key = (
            review.channel,
            review.external_id,
            review.origin,
            review.commerce_id,
        )
        current = unique.get(key)
        if current is None:
            unique[key] = review
            continue

        new_version = _review_version(review)
        current_version = _review_version(current)
        if new_version == current_version:
            if _author_signature(review) != _author_signature(current):
                raise ReviewConflictError(
                    "duplicate review has conflicting author data"
                )
            continue
        if new_version > current_version:
            unique[key] = review

    return [unique[key] for key in sorted(unique)]


class SyntheticReviewsAdapter:
    """Deterministic synthetic adapter; no external account or network."""

    def fetch_new_reviews(
        self,
        connection: ReviewConnection,
        catalog: Iterable[Mapping[str, Any]] = SYNTHETIC_CATALOG,
        since_cursor: str | None = None,
    ) -> ReviewPage:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")
        if not connection.commerce_id or not connection.external_account_id:
            raise ReviewContractError("connection fields are required")

        cursor_value: datetime | None = None
        cursor_text: str | None = None
        if since_cursor is not None:
            cursor_text = normalize_timestamp(since_cursor, "since_cursor")
            if cursor_text is None:
                raise ReviewContractError("since_cursor is required")
            cursor_value = _timestamp_value(cursor_text)

        normalized: list[NormalizedReview] = []
        if catalog is None or isinstance(catalog, (str, bytes, Mapping)):
            raise ReviewContractError("catalog must contain review mappings")

        for raw in catalog:
            if not isinstance(raw, Mapping):
                raise ReviewContractError("catalog entries must be mappings")
            review = normalize_review(raw)
            if review.origin != "synthetic":
                raise ReviewContractError("synthetic catalog cannot contain live origin")
            if review.commerce_id != connection.commerce_id:
                raise ReviewContractError(
                    "review commerce_id does not match the connection"
                )
            if cursor_value is not None:
                if _timestamp_value(review.received_at) <= cursor_value:
                    continue
            normalized.append(review)

        reviews = deduplicate_reviews(normalized)
        if reviews:
            latest = max(reviews, key=lambda review: _timestamp_value(review.received_at))
            next_cursor = normalize_timestamp(latest.received_at, "next_cursor")
        else:
            next_cursor = cursor_text
        return ReviewPage(reviews=reviews, next_cursor=next_cursor)


SyntheticReviewAdapter = SyntheticReviewsAdapter
