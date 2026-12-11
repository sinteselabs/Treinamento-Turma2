from collections.abc import Iterable, Mapping
from typing import Any

from app.domain.review_contract import NormalizedReview, normalize_review


SYNTHETIC_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "external_id": "google-synthetic-001",
        "channel": "google",
        "text": "Atendimento sintetico cordial e ambiente acolhedor.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintetico A",
        "published_at": "2026-01-10T14:30:00Z",
        "received_at": "2026-01-10T14:35:00Z",
    },
    {
        "external_id": "google-synthetic-002",
        "channel": "google",
        "text": "Experiencia sintetica satisfatoria, com tempo de espera curto.",
        "rating": 4,
        "recommendation": None,
        "author_label": "Cliente sintetico B",
        "published_at": "2026-02-11T16:20:00Z",
        "received_at": "2026-02-11T16:25:00Z",
    },
    {
        "external_id": "facebook-synthetic-001",
        "channel": "facebook",
        "text": "Recomendacao sintetica positiva pela qualidade do atendimento.",
        "rating": None,
        "recommendation": "positive",
        "author_label": "Autor sintetico C",
        "published_at": "2026-03-12T18:10:00Z",
        "received_at": "2026-03-12T18:15:00Z",
    },
    {
        "external_id": "facebook-synthetic-002",
        "channel": "facebook",
        "text": "Recomendacao sintetica negativa sobre o tempo de espera.",
        "rating": None,
        "recommendation": "negative",
        "author_label": "Autor sintetico D",
        "published_at": "2026-04-13T11:40:00Z",
        "received_at": "2026-04-13T11:45:00Z",
    },
)


def deduplicate_reviews(
    reviews: Iterable[NormalizedReview],
) -> list[NormalizedReview]:
    unique: dict[tuple[str, str], NormalizedReview] = {}
    for review in reviews:
        key = (review.channel, review.external_id)
        unique.setdefault(key, review)
    return list(unique.values())


class SyntheticReviewsAdapter:
    """Deterministic plug-and-play adapter; no external account or network."""

    def fetch_new_reviews(
        self,
        catalog: Iterable[Mapping[str, Any]] = SYNTHETIC_CATALOG,
    ) -> list[NormalizedReview]:
        normalized = [normalize_review(raw) for raw in catalog]
        return deduplicate_reviews(normalized)


SyntheticReviewAdapter = SyntheticReviewsAdapter
