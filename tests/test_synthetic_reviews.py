import pytest

from app.adapters.synthetic_reviews import (
    SYNTHETIC_CATALOG,
    SyntheticReviewsAdapter,
    deduplicate_reviews,
)
from app.domain.review_contract import (
    ReviewConflictError,
    ReviewConnection,
    ReviewContractError,
    normalize_review,
)

SYNTHETIC_CONNECTION = ReviewConnection(
    commerce_id="commerce-synthetic-001",
    external_account_id="account-synthetic",
)


def test_contract_normalizes_google_and_facebook_payloads():
    google = normalize_review(
        {
            "external_id": " google-001 ",
            "channel": " Google ",
            "origin": "live",
            "text": " Atendimento excelente ",
            "rating": 5,
            "author_external_id": "author-123",
            "published_at": "2026-01-10T11:30:00-03:00",
            "received_at": "2026-01-10T14:35:00Z",
        }
    )
    facebook = normalize_review(
        {
            "external_id": "facebook-001",
            "channel": "facebook",
            "origin": "synthetic",
            "text": " Recomendacao positiva ",
            "recommendation": " POSITIVE ",
            "author_label": "Autor sintetico",
            "published_at": "2026-03-12T18:10:00Z",
            "received_at": "2026-03-12T18:15:00Z",
        }
    )

    assert google.external_id == "google-001"
    assert google.origin == "live"
    assert google.rating == 5
    assert google.text == "Atendimento excelente"
    assert google.author_label is None
    assert google.author_external_id == "author-123"
    assert google.published_at == "2026-01-10T14:30:00Z"
    assert facebook.recommendation == "positive"
    assert facebook.rating is None


@pytest.mark.parametrize("field", ["external_id", "id"])
def test_contract_rejects_missing_external_id(field):
    raw = {
        "channel": "google",
        "origin": "live",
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
            "origin": "live",
            "rating": 5,
            "received_at": "2026-99-10T14:35:00Z",
        },
        {
            "external_id": "google-missing-zone",
            "channel": "google",
            "origin": "live",
            "rating": 5,
            "received_at": "2026-01-10T14:35:00",
        },
        {
            "external_id": "google-underflow",
            "channel": "google",
            "origin": "live",
            "rating": 5,
            "received_at": "0001-01-01T00:00:00+01:00",
        },
        {
            "external_id": "google-overflow",
            "channel": "google",
            "origin": "live",
            "rating": 5,
            "received_at": "9999-12-31T23:59:59-01:00",
        },
    ],
)
def test_contract_rejects_invalid_dates(raw):
    with pytest.raises(ReviewContractError, match="timestamp|timezone"):
        normalize_review(raw)


@pytest.mark.parametrize("rating", [True, 0, 6, 3.5, "5"])
def test_contract_rejects_invalid_rating(rating):
    with pytest.raises(ReviewContractError, match="rating"):
        normalize_review(
            {
                "external_id": "google-invalid-rating",
                "channel": "google",
                "origin": "live",
                "rating": rating,
                "received_at": "2026-01-10T14:35:00Z",
            }
        )


@pytest.mark.parametrize(
    ("channel", "wrong_field", "value"),
    [
        ("google", "recommendation", "positive"),
        ("facebook", "rating", 5),
    ],
)
def test_contract_rejects_channel_specific_mismatch(channel, wrong_field, value):
    raw = {
        "external_id": f"{channel}-invalid-field",
        "channel": channel,
        "origin": "live",
        "received_at": "2026-01-10T14:35:00Z",
        wrong_field: value,
    }
    with pytest.raises(ReviewContractError):
        normalize_review(raw)


def test_origin_is_required_and_cannot_be_invented():
    with pytest.raises(ReviewContractError, match="origin"):
        normalize_review(
            {
                "external_id": "google-no-origin",
                "channel": "google",
                "rating": 5,
                "received_at": "2026-01-10T14:35:00Z",
            }
        )


def test_synthetic_catalog_is_deterministic_and_normalized():
    adapter = SyntheticReviewsAdapter()

    first = adapter.fetch_new_reviews(SYNTHETIC_CONNECTION)
    second = adapter.fetch_new_reviews(SYNTHETIC_CONNECTION)

    assert first == second
    reviews = first.reviews
    assert {review.channel for review in reviews} == {"google", "facebook"}
    assert len(reviews) == len(SYNTHETIC_CATALOG)
    assert all(review.external_id for review in reviews)
    assert all(review.origin == "synthetic" for review in reviews)


def test_synthetic_catalog_deduplicates_repeated_entries_stably():
    adapter = SyntheticReviewsAdapter()
    catalog = list(SYNTHETIC_CATALOG) + [SYNTHETIC_CATALOG[0]]

    result = adapter.fetch_new_reviews(SYNTHETIC_CONNECTION, catalog).reviews
    ids = [(review.channel, review.external_id) for review in result]

    assert len(ids) == len(set(ids))
    assert ids.count(("google", "google-synthetic-001")) == 1


def test_deduplication_keeps_the_most_recent_version_across_channels():
    old = normalize_review(
        {
            **SYNTHETIC_CATALOG[0],
            "text": "versao antiga",
            "rating": 5,
            "received_at": "2026-01-10T14:35:00Z",
        }
    )
    new = normalize_review(
        {
            **SYNTHETIC_CATALOG[0],
            "text": "versao nova",
            "rating": 1,
            "received_at": "2026-02-10T14:35:00Z",
        }
    )

    result = deduplicate_reviews([old, new])

    assert len(result) == 1
    assert result[0].text == "versao nova"
    assert result[0].rating == 1


def test_connection_rejects_review_from_another_commerce():
    adapter = SyntheticReviewsAdapter()
    connection = ReviewConnection(
        commerce_id="commerce-other",
        external_account_id="account-synthetic",
    )

    with pytest.raises(ReviewContractError, match="commerce_id"):
        adapter.fetch_new_reviews(connection=connection)


def test_cursor_filters_old_reviews_and_returns_next_cursor():
    adapter = SyntheticReviewsAdapter()

    page = adapter.fetch_new_reviews(
        SYNTHETIC_CONNECTION,
        since_cursor="2026-03-01T00:00:00+00:00",
    )

    assert [review.external_id for review in page.reviews] == [
        "facebook-synthetic-001",
        "facebook-synthetic-002",
    ]
    assert page.next_cursor == "2026-04-13T11:45:00Z"


def test_cursor_rejects_garbage():
    adapter = SyntheticReviewsAdapter()

    with pytest.raises(ReviewContractError, match="since_cursor"):
        adapter.fetch_new_reviews(
            SYNTHETIC_CONNECTION,
            since_cursor="garbage",
        )


def test_cursor_normalizes_equivalent_formats():
    adapter = SyntheticReviewsAdapter()

    z_page = adapter.fetch_new_reviews(
        SYNTHETIC_CONNECTION,
        since_cursor="2026-03-12T18:15:00Z",
    )
    offset_page = adapter.fetch_new_reviews(
        SYNTHETIC_CONNECTION,
        since_cursor="2026-03-12T20:15:00+02:00",
    )

    assert z_page.reviews == offset_page.reviews
    assert z_page.next_cursor == offset_page.next_cursor


def test_cursor_preserves_microseconds_and_same_second_after_cursor():
    adapter = SyntheticReviewsAdapter()
    catalog = [
        {
            **SYNTHETIC_CATALOG[0],
            "received_at": "2026-01-10T14:35:00.500000Z",
        }
    ]

    page = adapter.fetch_new_reviews(
        SYNTHETIC_CONNECTION,
        catalog,
        since_cursor="2026-01-10T14:35:00Z",
    )

    assert [review.external_id for review in page.reviews] == [
        "google-synthetic-001"
    ]
    assert page.next_cursor == "2026-01-10T14:35:00.500000Z"


def test_connection_is_required():
    adapter = SyntheticReviewsAdapter()

    with pytest.raises(ReviewContractError, match="connection"):
        adapter.fetch_new_reviews(None)


def test_catalog_rejects_live_origin():
    adapter = SyntheticReviewsAdapter()
    catalog = [{**SYNTHETIC_CATALOG[0], "origin": "live"}]

    with pytest.raises(ReviewContractError, match="live origin"):
        adapter.fetch_new_reviews(SYNTHETIC_CONNECTION, catalog)


@pytest.mark.parametrize("catalog", [None, "not-a-catalog", [None], [123]])
def test_catalog_requires_a_mapping_batch(catalog):
    adapter = SyntheticReviewsAdapter()

    with pytest.raises(ReviewContractError):
        adapter.fetch_new_reviews(SYNTHETIC_CONNECTION, catalog)


def test_deduplication_conflicts_on_same_version_and_different_author():
    first = normalize_review(
        {**SYNTHETIC_CATALOG[0], "author_label": "Cliente A"}
    )
    second = normalize_review(
        {**SYNTHETIC_CATALOG[0], "author_label": "Cliente B"}
    )

    with pytest.raises(ReviewConflictError, match="conflicting author"):
        deduplicate_reviews([first, second])


def test_deduplication_separates_origin_and_commerce():
    synthetic = normalize_review(SYNTHETIC_CATALOG[0])
    live = normalize_review(
        {
            **SYNTHETIC_CATALOG[0],
            "origin": "live",
            "commerce_id": "commerce-other",
        }
    )

    result = deduplicate_reviews([synthetic, live])

    assert len(result) == 2


def test_same_external_id_in_different_channels_is_not_deduplicated():
    google = normalize_review(
        {**SYNTHETIC_CATALOG[0], "external_id": "shared-id"}
    )
    facebook = normalize_review(
        {
            **SYNTHETIC_CATALOG[2],
            "external_id": "shared-id",
        }
    )

    result = deduplicate_reviews([google, facebook])

    assert len(result) == 2


@pytest.mark.parametrize("reverse", [False, True])
def test_deduplication_handles_missing_published_at(reverse):
    without_published = normalize_review(
        {
            **SYNTHETIC_CATALOG[0],
            "published_at": None,
        }
    )
    with_published = normalize_review(SYNTHETIC_CATALOG[0])
    copies = (
        [with_published, without_published]
        if reverse
        else [without_published, with_published]
    )

    result = deduplicate_reviews(copies)

    assert len(result) == 1
    assert result[0].published_at is not None
