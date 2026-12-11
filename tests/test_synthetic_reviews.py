import pytest

from app.adapters.synthetic_reviews import (
    SYNTHETIC_CATALOG,
    SyntheticReviewsAdapter,
)
from app.domain.review_contract import (
    ReviewContractError,
    normalize_review,
)


def test_contract_normalizes_google_and_facebook_payloads():
    google = normalize_review(
        {
            "external_id": " google-001 ",
            "channel": " Google ",
            "text": " Atendimento excelente ",
            "rating": 5,
            "author_label": " Autor sintetico ",
            "published_at": "2026-01-10T11:30:00-03:00",
            "received_at": "2026-01-10T14:35:00Z",
        }
    )
    facebook = normalize_review(
        {
            "external_id": "facebook-001",
            "channel": "facebook",
            "text": " Recomendacao positiva ",
            "recommendation": " POSITIVE ",
            "author_label": "Autor sintetico",
            "published_at": "2026-03-12T18:10:00Z",
            "received_at": "2026-03-12T18:15:00Z",
        }
    )

    assert google.external_id == "google-001"
    assert google.rating == 5
    assert google.text == "Atendimento excelente"
    assert google.published_at == "2026-01-10T14:30:00Z"
    assert facebook.recommendation == "positive"
    assert facebook.rating is None


@pytest.mark.parametrize("field", ["external_id", "id"])
def test_contract_rejects_missing_external_id(field):
    raw = {
        "channel": "google",
        "rating": 5,
        "received_at": "2026-01-10T14:35:00Z",
    }
    if field == "external_id":
        raw["external_id"] = " "

    with pytest.raises(ReviewContractError, match="external_id"):
        normalize_review(raw)


@pytest.mark.parametrize(
    "raw",
    [
        {
            "external_id": "google-invalid-date",
            "channel": "google",
            "rating": 5,
            "received_at": "2026-99-10T14:35:00Z",
        },
        {
            "external_id": "google-missing-zone",
            "channel": "google",
            "rating": 5,
            "received_at": "2026-01-10T14:35:00",
        },
    ],
)
def test_contract_rejects_invalid_dates(raw):
    with pytest.raises(ReviewContractError, match="timestamp|timezone"):
        normalize_review(raw)


def test_synthetic_catalog_is_deterministic_and_normalized():
    adapter = SyntheticReviewsAdapter()

    first = adapter.fetch_new_reviews()
    second = adapter.fetch_new_reviews()

    assert first == second
    assert {review.channel for review in first} == {"google", "facebook"}
    assert len(first) == len(SYNTHETIC_CATALOG)
    assert all(review.external_id for review in first)
    assert all(review.author_label for review in first)


def test_synthetic_catalog_deduplicates_repeated_entries_stably():
    adapter = SyntheticReviewsAdapter()
    catalog = list(SYNTHETIC_CATALOG) + [SYNTHETIC_CATALOG[0]]

    result = adapter.fetch_new_reviews(catalog)
    ids = [(review.channel, review.external_id) for review in result]

    assert len(ids) == len(set(ids))
    assert ids.count(("google", "google-synthetic-001")) == 1
