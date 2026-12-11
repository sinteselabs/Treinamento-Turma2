import asyncio
from datetime import datetime, timezone

import pytest

from app.adapters.meta import (
    MetaAPIError,
    MetaAuthorizationError,
    MetaAdapter,
    deduplicate_recommendations,
    fetch_new_reviews,
    normalize_meta_recommendation,
)


class FakeResponse:
    def __init__(self, payload, status_code=200):
        self.payload = payload
        self.status_code = status_code

    def json(self):
        return self.payload


def test_normalizes_recommendation_fields_and_keeps_missing_optional_fields():
    review = normalize_meta_recommendation(
        {
            "id": " recommendation-123 ",
            "created_time": "2026-12-10T12:30:00+0000",
            "review_text": "  Atendimento excelente!  ",
            "recommendation_type": "POSITIVE",
            "reviewer": {"id": "author-7", "name": "Ana"},
        }
    )

    assert review == {
        "external_review_id": "recommendation-123",
        "author_name": "Ana",
        "author_external_id": "author-7",
        "rating": None,
        "recommendation_type": "positive",
        "review_text": "Atendimento excelente!",
        "published_at": "2026-12-10T12:30:00Z",
    }


def test_deduplicates_external_ids_in_input_and_against_seen_ids():
    raw = [
        {"id": "meta-1", "recommendation_type": "positive"},
        {"id": "meta-1", "recommendation_type": "negative"},
        {"id": "meta-2"},
        {"open_graph_story": {"id": "meta-2"}},
    ]

    result = deduplicate_recommendations(raw, seen_external_ids={"meta-2"})

    assert [item["external_review_id"] for item in result] == ["meta-1"]


def test_missing_external_id_is_not_invented():
    assert normalize_meta_recommendation({"review_text": "sem id"}) is None


def test_normalizes_optional_rating_from_meta_payload():
    review = normalize_meta_recommendation(
        {
            "id": "recommendation-rating",
            "rating": 5,
            "created_time": "2026-12-10T12:30:00Z",
        }
    )

    assert review is not None
    assert review["rating"] == 5


def test_invalid_optional_rating_is_not_invented():
    review = normalize_meta_recommendation(
        {"id": "recommendation-rating", "rating": 99}
    )

    assert review is not None
    assert review["rating"] is None


def test_fetch_only_recommendations_after_connection_and_deduplicates():
    calls = []

    async def fake_get(url, *, params):
        calls.append((url, params))
        return FakeResponse(
            {
                "data": [
                    {
                        "id": "old",
                        "created_time": "2026-12-09T10:00:00Z",
                        "recommendation_type": "positive",
                    },
                    {
                        "id": "new-1",
                        "created_time": "2026-12-10T10:00:00Z",
                        "recommendation_type": "negative",
                        "reviewer": {"id": "42", "name": "Bruno"},
                    },
                    {
                        "id": "new-1",
                        "created_time": "2026-12-10T11:00:00Z",
                        "recommendation_type": "negative",
                    },
                    {"created_time": "2026-12-10T12:00:00Z"},
                ]
            }
        )

    result = asyncio.run(
        fetch_new_reviews(
            "page-123",
            "valid-token",
            connected_at=datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc),
            seen_external_ids={"old"},
            http_get=fake_get,
        )
    )

    assert [item["external_review_id"] for item in result] == ["new-1"]
    assert result[0]["author_external_id"] == "42"
    assert len(calls) == 1
    assert calls[0][1]["access_token"] == "valid-token"


def test_invalid_token_returns_clear_authorization_failure():
    async def fake_get(url, *, params):
        return FakeResponse(
            {"error": {"code": 190, "message": "Invalid OAuth access token"}},
            status_code=400,
        )

    adapter = MetaAdapter("page-123", "expired-token", http_get=fake_get)
    with pytest.raises(MetaAuthorizationError, match="autorização.*Invalid OAuth"):
        asyncio.run(adapter.fetch_new_reviews())


def test_insufficient_scope_returns_authorization_failure():
    async def fake_get(url, *, params):
        return FakeResponse(
            {"error": {"code": 10, "message": "Insufficient permission"}},
            status_code=403,
        )

    adapter = MetaAdapter("page-123", "valid-token", http_get=fake_get)
    with pytest.raises(MetaAuthorizationError, match="autorização"):
        asyncio.run(adapter.fetch_new_reviews())


def test_other_api_error_is_distinct_from_authorization():
    async def fake_get(url, *, params):
        return FakeResponse(
            {"error": {"code": 1, "message": "Temporary upstream error"}},
            status_code=500,
        )

    adapter = MetaAdapter("page-123", "valid-token", http_get=fake_get)
    with pytest.raises(MetaAPIError, match="API Meta"):
        asyncio.run(adapter.fetch_new_reviews())


def test_missing_token_returns_clear_authorization_failure():
    with pytest.raises(MetaAuthorizationError, match="não informado"):
        MetaAdapter("page-123", "")


def test_invalid_connection_mark_is_rejected():
    adapter = MetaAdapter("page-123", "valid-token")
    with pytest.raises(ValueError, match="connected_at"):
        asyncio.run(adapter.fetch_new_reviews(connected_at="not-a-date"))


def test_malformed_json_is_a_meta_api_error():
    class MalformedResponse:
        status_code = 200

        def json(self):
            raise ValueError("not json")

    async def fake_get(url, *, params):
        return MalformedResponse()

    adapter = MetaAdapter("page-123", "valid-token", http_get=fake_get)
    with pytest.raises(MetaAPIError, match="JSON válido"):
        asyncio.run(adapter.fetch_new_reviews())
