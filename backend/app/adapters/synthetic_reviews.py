from collections.abc import Iterable, Mapping
from typing import Any

from app.domain.review_contract import (
    NormalizedReview,
    ReviewConnection,
    ReviewContractError,
    ReviewPage,
    normalize_review,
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


def _review_version(review: NormalizedReview) -> tuple[str, str, str, int, str]:
    return (
        review.received_at,
        review.published_at or "",
        review.text or "",
        review.rating if review.rating is not None else -1,
        review.recommendation or "",
    )


def deduplicate_reviews(
    reviews: Iterable[NormalizedReview],
) -> list[NormalizedReview]:
    unique: dict[tuple[str, str], NormalizedReview] = {}
    for review in reviews:
        key = (review.channel, review.external_id)
        current = unique.get(key)
        if current is None or _review_version(review) > _review_version(current):
            unique[key] = review
    return [unique[key] for key in sorted(unique)]


class SyntheticReviewsAdapter:
    """Deterministic synthetic adapter; no external account or network."""

    def fetch_new_reviews(
        self,
        catalog: Iterable[Mapping[str, Any]] = SYNTHETIC_CATALOG,
        connection: ReviewConnection | None = None,
        since_cursor: str | None = None,
    ) -> ReviewPage:
        normalized: list[NormalizedReview] = []
        for raw in catalog:
            review = normalize_review(raw)
            if connection is not None:
                if review.commerce_id != connection.commerce_id:
                    raise ReviewContractError(
                        "review commerce_id does not match the connection"
                    )
            if since_cursor is not None and review.received_at <= since_cursor:
                continue
            normalized.append(review)

        reviews = deduplicate_reviews(normalized)
        next_cursor = max(
            (review.received_at for review in reviews),
            default=since_cursor,
        )
        return ReviewPage(reviews=reviews, next_cursor=next_cursor)


SyntheticReviewAdapter = SyntheticReviewsAdapter
