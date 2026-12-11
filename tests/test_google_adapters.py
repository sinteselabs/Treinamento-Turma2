import asyncio
from types import SimpleNamespace

import pytest

from app.adapters.google import (
    GoogleAdapter,
    GoogleAuthorizationError,
    GoogleApiError,
    deduplicate_reviews,
    normalize_google_review,
)


def test_normalizes_google_review_and_maps_star_rating():
    review = normalize_google_review(
        {
            "name": "accounts/a1/locations/l1/reviews/r1",
            "reviewId": "r1",
            "reviewer": {
                "displayName": "Ana",
                "reviewerId": "author-1",
            },
            "starRating": "FIVE",
            "comment": "Excelente atendimento!",
            "createTime": "2026-12-02T12:00:00Z",
        }
    )

    assert review == {
        "channel": "google",
        "external_review_id": "r1",
        "author_name": "Ana",
        "author_external_id": "author-1",
        "rating": 5,
        "recommendation_type": None,
        "review_text": "Excelente atendimento!",
        "published_at": "2026-12-02T12:00:00Z",
    }


def test_normalization_rejects_review_without_external_id():
    assert normalize_google_review({"comment": "Sem identificador"}) is None


def test_deduplication_is_stable_across_response_and_existing_ids():
    reviews = [
        {"name": "accounts/a/locations/l/reviews/r1", "starRating": "ONE"},
        {"reviewId": "r1", "starRating": "TWO"},
        {"reviewId": "r2", "starRating": "THREE"},
    ]

    assert [
        item["external_review_id"]
        for item in deduplicate_reviews(reviews, {"r0", "r2"})
    ] == ["r1"]


class _FakeHttpResponse:
    def __init__(self, status_code: int, payload: dict | None = None) -> None:
        self.status_code = status_code
        self.status = status_code
        self._payload = payload or {}
        self.text = ""

    def json(self):
        return self._payload


class _FakeHttpClient:
    def __init__(self, status_code: int, payload: dict | None = None) -> None:
        self.status_code = status_code
        self.payload = payload
        self.calls = []

    def get(self, url, headers):
        self.calls.append((url, headers))
        return _FakeHttpResponse(self.status_code, self.payload)


def test_fetch_new_reviews_filters_connection_boundary_and_paginates():
    client = _FakeHttpClient(
        200,
        {
            "reviews": [
                {
                    "reviewId": "old",
                    "starRating": "ONE",
                    "createTime": "2026-11-30T12:00:00Z",
                },
                {
                    "reviewId": "new",
                    "reviewer": {"displayName": "Bruno"},
                    "starRating": "FIVE",
                    "comment": "Novo",
                    "createTime": "2026-12-02T12:00:00Z",
                },
            ],
            "nextPageToken": "next-1",
        },
    )
    adapter = GoogleAdapter(http_client=client)

    result = asyncio.run(
        adapter.fetch_new_reviews(
            account_id="a1",
            location_id="l1",
            access_token="token-1",
            connected_at="2026-12-01T00:00:00Z",
        )
    )

    assert result["ok"] is True
    assert [review["external_review_id"] for review in result["reviews"]] == ["new"]
    assert result["next_page_token"] == "next-1"
    assert client.calls[0][1]["Authorization"] == "Bearer token-1"


def test_expired_or_revoked_token_raises_google_authorization_error():
    client = _FakeHttpClient(401)
    adapter = GoogleAdapter(http_client=client)

    with pytest.raises(GoogleAuthorizationError, match="inválida|expirada|ausente"):
        asyncio.run(
            adapter.fetch_new_reviews(
                account_id="a1",
                location_id="l1",
                access_token="expired",
            )
        )


def test_forbidden_scope_raises_google_authorization_error():
    client = _FakeHttpClient(403)
    adapter = GoogleAdapter(http_client=client)

    with pytest.raises(GoogleAuthorizationError, match="escopo"):
        asyncio.run(
            adapter.fetch_new_reviews(
                account_id="a1",
                location_id="l1",
                access_token="token",
            )
        )


def test_missing_token_never_reports_success():
    adapter = GoogleAdapter()

    with pytest.raises(GoogleAuthorizationError, match="ausente"):
        asyncio.run(adapter.fetch_new_reviews(account_id="a1", location_id="l1"))


def test_transport_failure_is_clear_and_is_not_success():
    client = SimpleNamespace(get=lambda url, headers: (_ for _ in ()).throw(OSError("offline")))
    adapter = GoogleAdapter(http_client=client)

    with pytest.raises(GoogleApiError, match="Falha"):
        asyncio.run(
            adapter.fetch_new_reviews(
                account_id="a1",
                location_id="l1",
                access_token="token",
            )
        )
