import pytest

from app.adapters.google_synthetic import (
    GOOGLE_SYNTHETIC_CATALOG,
    GoogleSyntheticAdapter,
    GoogleSyntheticExpiredAuthorizationError,
    GoogleSyntheticForbiddenError,
    GoogleSyntheticRateLimitedError,
    GoogleSyntheticServerError,
    GoogleSyntheticTimeoutError,
    GoogleSyntheticWrongReviewError,
)
from app.adapters.synthetic_reviews import SYNTHETIC_CATALOG
from app.domain.review_contract import (
    InsufficientScopeError,
    InvalidTokenError,
    ReviewConnection,
    ReviewContractError,
)


CONNECTION = ReviewConnection(
    commerce_id="commerce-synthetic-001",
    external_account_id="account-synthetic-google",
)


def test_catalog_is_google_synthetic_stable_realistic_and_has_edge_cases():
    google = GOOGLE_SYNTHETIC_CATALOG

    assert len({item["external_id"] for item in google}) == 29
    assert all(item["channel"] == "google" for item in google)
    assert all(item["origin"] == "synthetic" for item in google)
    assert all(item["author_external_id"] is None for item in google)
    assert any(item["text"] is None for item in google)
    assert any(item["rating"] == 1 for item in google)
    assert sum(item["external_id"] == "google-sim-006" for item in google) == 2
    supplied = [item for item in google if 7 <= int(item["external_id"][-3:]) <= 29]
    assert len(supplied) == 23
    assert {rating: sum(item["rating"] == rating for item in supplied) for rating in range(1, 6)} == {
        1: 10, 2: 3, 3: 1, 4: 2, 5: 7,
    }
    assert all("Meatz" not in item["text"] and "Kelvin" not in item["text"] for item in supplied)

    existing_ids = {item["external_id"] for item in SYNTHETIC_CATALOG}
    assert existing_ids.isdisjoint({item["external_id"] for item in google})


def test_fetch_normalizes_filters_cutoff_and_deduplicates():
    adapter = GoogleSyntheticAdapter()

    page = adapter.fetch_new_reviews(
        CONNECTION,
        since_cursor="2026-02-11T16:25:00Z",
    )

    assert [review.external_id for review in page.reviews[:4]] == [
        "google-sim-003",
        "google-sim-004",
        "google-sim-005",
        "google-sim-006",
    ]
    assert len({review.external_id for review in page.reviews}) == 27
    assert all(review.origin == "synthetic" for review in page.reviews)


def test_fetch_supports_stable_pagination_and_terminal_cursor():
    adapter = GoogleSyntheticAdapter()

    first = adapter.fetch_new_reviews(CONNECTION, page_size=2)
    second = adapter.fetch_new_reviews(CONNECTION, since_cursor=first.next_cursor, page_size=2)
    third = adapter.fetch_new_reviews(CONNECTION, since_cursor=second.next_cursor, page_size=2)
    cursor = third.next_cursor
    all_reviews = first.reviews + second.reviews + third.reviews
    while True:
        page = adapter.fetch_new_reviews(CONNECTION, since_cursor=cursor, page_size=2)
        if not page.reviews:
            break
        all_reviews.extend(page.reviews)
        cursor = page.next_cursor

    assert len(first.reviews) == 2
    assert len(second.reviews) == 2
    assert len(third.reviews) == 2
    assert page.reviews == []
    assert len({review.external_id for review in all_reviews}) == 29
    assert third.next_cursor == "page:6"
    assert page.next_cursor == "2026-07-23T12:05:00Z"


def test_pagination_preserves_the_temporal_cutoff():
    adapter = GoogleSyntheticAdapter()

    first = adapter.fetch_new_reviews(
        CONNECTION,
        since_cursor="2026-02-11T16:25:00Z",
        page_size=2,
    )
    second = adapter.fetch_new_reviews(
        CONNECTION,
        since_cursor=first.next_cursor,
        page_size=2,
    )

    assert [review.external_id for review in first.reviews] == [
        "google-sim-003",
        "google-sim-004",
    ]
    assert [review.external_id for review in second.reviews] == [
        "google-sim-005",
        "google-sim-006",
    ]
    assert second.next_cursor == "page:4:2026-02-11T16:25:00Z"


def test_pagination_rejects_invalid_cursor_and_cursor_without_page_size():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(ReviewContractError, match="requires page_size"):
        adapter.fetch_new_reviews(CONNECTION, since_cursor="page:2", page_size=None)
    with pytest.raises(ReviewContractError, match="invalid"):
        adapter.fetch_new_reviews(CONNECTION, since_cursor="page:-1", page_size=2)
    with pytest.raises(ReviewContractError, match="invalid"):
        adapter.fetch_new_reviews(CONNECTION, since_cursor="page:x", page_size=2)


def test_fetch_failure_scenarios_use_contract_errors():
    with pytest.raises(InvalidTokenError):
        GoogleSyntheticAdapter("invalid_token").fetch_new_reviews(CONNECTION)
    with pytest.raises(InsufficientScopeError):
        GoogleSyntheticAdapter().fetch_new_reviews(CONNECTION, scenario="insufficient_scope")
    with pytest.raises(GoogleSyntheticTimeoutError):
        GoogleSyntheticAdapter().fetch_new_reviews(CONNECTION, scenario="timeout")
    with pytest.raises(ReviewContractError, match="unknown"):
        GoogleSyntheticAdapter().fetch_new_reviews(CONNECTION, scenario="timout")


def test_publish_success_and_get_reply_are_explicitly_simulated():
    adapter = GoogleSyntheticAdapter()

    reply = adapter.publish_reply(
        CONNECTION,
        "google-sim-001",
        "Obrigado pela avaliação.",
    )

    assert reply.state == "published"
    assert reply.origin == "synthetic"
    assert reply.simulated is True
    assert reply.text == "Obrigado pela avaliação."
    assert reply.external_reply_id is not None
    assert adapter.get_reply(CONNECTION, reply.reply_id).to_dict() == reply.to_dict()


def test_new_supplied_review_accepts_simulated_reply():
    adapter = GoogleSyntheticAdapter()
    reply = adapter.publish_reply(CONNECTION, "google-sim-029", "Obrigado pelo comentário.")
    assert reply.review_external_id == "google-sim-029"
    assert reply.origin == "synthetic"
    assert reply.simulated is True


def test_timeout_landed_is_reconciled_from_google_state():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticTimeoutError):
        adapter.publish_reply(
            CONNECTION,
            "google-sim-002",
            "Obrigado pelo comentário.",
            scenario="timeout_landed",
        )

    reply_id = "google-simulated-reply-google-sim-002"
    reply = adapter.get_reply(CONNECTION, reply_id)
    assert reply.state == "uncertain_result"
    reconciled = adapter.reconcile_reply(CONNECTION, reply_id)
    assert reconciled.state == "published"
    assert reconciled.external_reply_id is not None


def test_timeout_lost_remains_uncertain_and_never_publishes():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticTimeoutError):
        adapter.publish_reply(
            CONNECTION,
            "google-sim-002",
            "Obrigado pelo comentário.",
            scenario="timeout_lost",
        )

    reply_id = "google-simulated-reply-google-sim-002"
    reply = adapter.get_reply(CONNECTION, reply_id)
    assert reply.state == "uncertain_result"
    assert adapter.reconcile_reply(CONNECTION, reply_id).state == "uncertain_result"


def test_uncertain_is_reconciled_without_manual_confirmation():
    adapter = GoogleSyntheticAdapter()
    reply = adapter.publish_reply(
        CONNECTION,
        "google-sim-003",
        "Obrigado pelo contato.",
        scenario="uncertain",
    )

    assert adapter.reconcile_reply(CONNECTION, reply.reply_id).state == "uncertain_result"


def test_expired_authorization_does_not_publish():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticExpiredAuthorizationError):
        adapter.publish_reply(
            CONNECTION,
            "google-sim-004",
            "Resposta sintética.",
            scenario="expired_authorization",
        )

    reply = adapter.get_reply(CONNECTION, "google-simulated-reply-google-sim-004")
    assert reply.state == "expired_authorization"
    assert reply.external_reply_id is None


@pytest.mark.parametrize(
    ("scenario", "error_type"),
    [
        ("forbidden", GoogleSyntheticForbiddenError),
        ("rate_limited", GoogleSyntheticRateLimitedError),
        ("server_error", GoogleSyntheticServerError),
    ],
)
def test_publish_http_failure_scenarios(scenario, error_type):
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(error_type):
        adapter.publish_reply(
            CONNECTION,
            "google-sim-005",
            "Resposta sintética.",
            scenario=scenario,
        )


def test_unknown_publish_scenario_is_rejected_before_mutation():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(ReviewContractError, match="unknown"):
        adapter.publish_reply(CONNECTION, "google-sim-005", "Resposta.", scenario="timout")


def test_wrong_review_is_rejected():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticWrongReviewError, match="catalog"):
        adapter.publish_reply(CONNECTION, "google-live-999", "Resposta.")


def test_wrong_commerce_is_rejected_for_publish_get_and_reconcile():
    adapter = GoogleSyntheticAdapter()
    other_connection = ReviewConnection(
        commerce_id="commerce-synthetic-other",
        external_account_id="account-synthetic-google-other",
    )

    with pytest.raises(GoogleSyntheticWrongReviewError, match="commerce"):
        adapter.publish_reply(other_connection, "google-sim-001", "Resposta.")

    reply = adapter.publish_reply(CONNECTION, "google-sim-001", "Resposta.")
    with pytest.raises(GoogleSyntheticWrongReviewError, match="commerce"):
        adapter.get_reply(other_connection, reply.reply_id)
    with pytest.raises(GoogleSyntheticWrongReviewError, match="commerce"):
        adapter.reconcile_reply(other_connection, reply.reply_id)


def test_reply_text_page_size_page_cursor_and_connection_are_validated():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(ReviewContractError, match="text"):
        adapter.publish_reply(CONNECTION, "google-sim-001", " ")
    with pytest.raises(ReviewContractError, match="page_size"):
        adapter.fetch_new_reviews(CONNECTION, page_size=0)
    with pytest.raises(ReviewContractError, match="page_size"):
        adapter.fetch_new_reviews(CONNECTION, page_size=True)
    with pytest.raises(ReviewContractError, match="required"):
        adapter.publish_reply(None, "google-sim-001", "Resposta.")
