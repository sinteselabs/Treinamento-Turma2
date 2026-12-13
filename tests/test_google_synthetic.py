import pytest

from app.adapters.google_synthetic import (
    GOOGLE_SYNTHETIC_CATALOG,
    GoogleSyntheticAdapter,
    GoogleSyntheticExpiredAuthorizationError,
    GoogleSyntheticTimeoutError,
    GoogleSyntheticWrongReviewError,
)
from app.domain.review_contract import ReviewConnection, ReviewContractError


CONNECTION = ReviewConnection(
    commerce_id="commerce-synthetic-001",
    external_account_id="account-synthetic-google",
)


def test_catalog_is_google_synthetic_stable_realistic_and_has_edge_cases():
    google = GOOGLE_SYNTHETIC_CATALOG

    assert len({item["external_id"] for item in google}) == 6
    assert all(item["channel"] == "google" for item in google)
    assert all(item["origin"] == "synthetic" for item in google)
    assert all(item["author_external_id"] is None for item in google)
    assert any(item["text"] is None for item in google)
    assert any(item["rating"] == 1 for item in google)
    assert sum(item["external_id"] == "google-synthetic-006" for item in google) == 2


def test_fetch_normalizes_filters_cutoff_and_deduplicates():
    adapter = GoogleSyntheticAdapter()

    page = adapter.fetch_new_reviews(
        CONNECTION,
        since_cursor="2026-02-11T16:25:00Z",
    )

    assert [review.external_id for review in page.reviews] == [
        "google-synthetic-003",
        "google-synthetic-004",
        "google-synthetic-005",
        "google-synthetic-006",
    ]
    assert len({review.external_id for review in page.reviews}) == 4
    assert all(review.origin == "synthetic" for review in page.reviews)


def test_fetch_supports_stable_pagination():
    adapter = GoogleSyntheticAdapter()

    first = adapter.fetch_new_reviews(CONNECTION, page_size=2)
    second = adapter.fetch_new_reviews(
        CONNECTION,
        since_cursor=first.next_cursor,
        page_size=2,
    )

    assert len(first.reviews) == 2
    assert len(second.reviews) == 2
    assert first.next_cursor == "page:2"
    assert len({review.external_id for review in first.reviews + second.reviews}) == 4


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
        "google-synthetic-003",
        "google-synthetic-004",
    ]
    assert [review.external_id for review in second.reviews] == [
        "google-synthetic-005",
        "google-synthetic-006",
    ]


def test_publish_success_and_get_reply_are_explicitly_simulated():
    adapter = GoogleSyntheticAdapter()

    reply = adapter.publish_reply(
        CONNECTION,
        "google-synthetic-001",
        "Obrigado pela avaliacao.",
    )

    assert reply.state == "published"
    assert reply.origin == "synthetic"
    assert reply.simulated is True
    assert reply.external_reply_id is not None
    assert adapter.get_reply(reply.reply_id).to_dict() == reply.to_dict()


def test_publish_timeout_records_uncertain_temporary_state():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticTimeoutError):
        adapter.publish_reply(
            CONNECTION,
            "google-synthetic-002",
            "Obrigado pelo comentario.",
            scenario="timeout",
        )

    reply = adapter.get_reply("google-synthetic-reply-google-synthetic-002")
    assert reply.state == "temporary_failure"
    assert reply.external_reply_id is None
    assert adapter.reconcile_reply(reply.reply_id).state == "temporary_failure"


def test_uncertain_confirmation_is_reconciled_only_when_confirmed():
    adapter = GoogleSyntheticAdapter()
    reply = adapter.publish_reply(
        CONNECTION,
        "google-synthetic-003",
        "Obrigado pelo contato.",
        scenario="uncertain",
    )

    assert adapter.reconcile_reply(reply.reply_id).state == "uncertain_result"
    confirmed = adapter.reconcile_reply(reply.reply_id, confirmed=True)
    assert confirmed.state == "published"
    assert confirmed.external_reply_id is not None


def test_expired_authorization_does_not_publish():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticExpiredAuthorizationError):
        adapter.publish_reply(
            CONNECTION,
            "google-synthetic-004",
            "Resposta sintetica.",
            scenario="expired_authorization",
        )

    reply = adapter.get_reply("google-synthetic-reply-google-synthetic-004")
    assert reply.state == "expired_authorization"
    assert reply.external_reply_id is None


def test_wrong_review_is_rejected():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(GoogleSyntheticWrongReviewError, match="catalog"):
        adapter.publish_reply(CONNECTION, "google-live-999", "Resposta.")


def test_wrong_commerce_is_rejected():
    adapter = GoogleSyntheticAdapter()
    other_connection = ReviewConnection(
        commerce_id="commerce-synthetic-other",
        external_account_id="account-synthetic-google-other",
    )

    with pytest.raises(GoogleSyntheticWrongReviewError, match="commerce"):
        adapter.publish_reply(
            other_connection,
            "google-synthetic-001",
            "Resposta.",
        )


def test_reply_text_and_page_size_are_validated():
    adapter = GoogleSyntheticAdapter()

    with pytest.raises(ReviewContractError, match="text"):
        adapter.publish_reply(CONNECTION, "google-synthetic-001", " ")
    with pytest.raises(ReviewContractError, match="page_size"):
        adapter.fetch_new_reviews(CONNECTION, page_size=0)
