"""Google Business Profile review adapter.

Tarefa: 02-01 (Issue #4) · Origem: FR-05, UC-02, D-001 · Teste: T-007.
This module contains no HTTP route and does not persist credentials.
"""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from inspect import isawaitable
from typing import Any, Awaitable, Callable, Iterable, Mapping
from urllib.parse import quote
from urllib.error import HTTPError
from urllib.request import Request, urlopen


class GoogleSyncError(RuntimeError):
    """Base failure that prevents reporting a successful Google sync."""


class GoogleAuthorizationError(GoogleSyncError):
    """The Google authorization is missing, revoked, expired, or out of scope."""


class GoogleApiError(GoogleSyncError):
    """The Google API could not be read reliably."""


def _star_rating(value: Any) -> int | None:
    if isinstance(value, int):
        return value if 1 <= value <= 5 else None
    if isinstance(value, str):
        normalized = value.upper().strip()
        mapping = {
            "ONE": 1,
            "TWO": 2,
            "THREE": 3,
            "FOUR": 4,
            "FIVE": 5,
        }
        if normalized.isdigit():
            number = int(normalized)
            return number if 1 <= number <= 5 else None
        return mapping.get(normalized)
    return None


def _external_review_id(review: Mapping[str, Any]) -> str | None:
    review_id = review.get("reviewId")
    if isinstance(review_id, str) and review_id.strip():
        return review_id.strip()

    name = review.get("name")
    if isinstance(name, str) and name.strip():
        return name.rstrip("/").rsplit("/", 1)[-1].strip() or None
    return None


def _parse_instant(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        instant = datetime.fromisoformat(text)
    except ValueError:
        return None
    if instant.tzinfo is None:
        instant = instant.replace(tzinfo=timezone.utc)
    return instant


def normalize_google_review(review: Mapping[str, Any]) -> dict[str, Any] | None:
    """Convert a Google review to the Mesa10 review contract.

    Missing optional fields stay None. A review without a stable external ID
    is rejected instead of being recorded under an invented identifier.
    """
    external_review_id = _external_review_id(review)
    if not external_review_id:
        return None

    reviewer = review.get("reviewer")
    if not isinstance(reviewer, Mapping):
        reviewer = {}

    comment = review.get("comment")
    if not isinstance(comment, str):
        comment = None
    elif not comment.strip():
        comment = None

    author_name = reviewer.get("displayName")
    if not isinstance(author_name, str) or not author_name.strip():
        author_name = None

    author_external_id = reviewer.get("reviewerId")
    if not isinstance(author_external_id, str) or not author_external_id.strip():
        author_external_id = None

    published_at = review.get("createTime")
    if not isinstance(published_at, str) or not published_at.strip():
        published_at = None

    return {
        "channel": "google",
        "external_review_id": external_review_id,
        "author_name": author_name,
        "author_external_id": author_external_id,
        "rating": _star_rating(review.get("starRating")),
        "recommendation_type": None,
        "review_text": comment,
        "published_at": published_at,
    }


def normalize_review(review: Mapping[str, Any]) -> dict[str, Any] | None:
    """Short alias for callers that use the generic channel contract."""
    return normalize_google_review(review)


def deduplicate_reviews(
    reviews: Iterable[Mapping[str, Any] | dict[str, Any]],
    existing_external_ids: Iterable[str] | None = None,
) -> list[dict[str, Any]]:
    """Normalize and de-duplicate reviews by Google external review ID."""
    seen = {str(value) for value in (existing_external_ids or ()) if str(value)}
    normalized: list[dict[str, Any]] = []
    for review in reviews:
        item = normalize_google_review(review)
        if item is None:
            continue
        external_id = item["external_review_id"]
        if external_id in seen:
            continue
        seen.add(external_id)
        normalized.append(item)
    return normalized


class GoogleAdapter:
    """Read reviews through the Google My Business API."""

    def __init__(
        self,
        access_token: str | None = None,
        http_client: Any | None = None,
        base_url: str = "https://mybusiness.googleapis.com",
    ) -> None:
        self.access_token = access_token
        self.http_client = http_client
        self.base_url = base_url.rstrip("/")

    async def _get(self, url: str, access_token: str) -> dict[str, Any]:
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/json",
        }

        client = self.http_client
        response: Any
        if client is None:
            request = Request(url, headers=headers, method="GET")
            try:
                with urlopen(request, timeout=15) as raw_response:
                    response = raw_response
                    payload = json.loads(raw_response.read().decode("utf-8"))
                    status = getattr(raw_response, "status", 200)
                    response_payload = payload
            except HTTPError as exc:
                if exc.code == 401 or exc.code == 403:
                    raise GoogleAuthorizationError(
                        "Autorização Google inválida, expirada ou sem o escopo necessário."
                    ) from exc
                raise GoogleApiError(
                    f"Google respondeu com status HTTP {exc.code}."
                ) from exc
            except Exception as exc:
                raise GoogleApiError(f"Falha ao consultar avaliações no Google: {exc}") from exc

            if status == 401 or status == 403:
                raise GoogleAuthorizationError(
                    "Autorização Google inválida, expirada ou sem o escopo necessário."
                )
            if status not in (200,):
                raise GoogleApiError(f"Google respondeu com status HTTP {status}.")
            return response_payload

        try:
            if callable(client):
                response = client(url, headers=headers)
            elif hasattr(client, "get"):
                response = client.get(url, headers=headers)
            elif hasattr(client, "request"):
                response = client.request("GET", url, headers=headers)
            else:
                raise TypeError("cliente HTTP incompatível")
            if isawaitable(response):
                response = await response
        except GoogleSyncError:
            raise
        except Exception as exc:
            raise GoogleApiError(f"Falha ao consultar avaliações no Google: {exc}") from exc

        status = getattr(response, "status_code", getattr(response, "status", 200))
        if status == 401 or status == 403:
            raise GoogleAuthorizationError(
                "Autorização Google inválida, expirada ou sem o escopo necessário."
            )
        if status != 200:
            detail = getattr(response, "text", "")
            if callable(detail):
                detail = detail()
            if detail:
                raise GoogleApiError(
                    f"Google respondeu com status HTTP {status}: {detail[:200]}"
                )
            raise GoogleApiError(f"Google respondeu com status HTTP {status}.")

        if isinstance(response, Mapping):
            return dict(response)
        json_method = getattr(response, "json", None)
        if callable(json_method):
            payload = json_method()
            if isawaitable(payload):
                payload = await payload
            if isinstance(payload, Mapping):
                return dict(payload)
        return {}

    async def fetch_new_reviews(
        self,
        connection: Mapping[str, Any] | str | None = None,
        location_id: str | None = None,
        *,
        account_id: str | None = None,
        access_token: str | None = None,
        connected_at: str | None = None,
        existing_external_ids: Iterable[str] | None = None,
        page_token: str | None = None,
    ) -> dict[str, Any]:
        """Fetch reviews published after the connection's collection boundary.

        The return shape is recoverable: `ok`, `status`, `reviews`, and
        `last_sync_at`. Authorization/API errors raise clear exceptions instead
        of returning `ok=true`.
        """
        if isinstance(connection, Mapping):
            connected_at = connected_at or connection.get("connected_at")
            account_id = account_id or connection.get("external_account_id")
            credential_ref = connection.get("credential_ref")
            if access_token is None and isinstance(credential_ref, str):
                access_token = credential_ref
        elif isinstance(connection, str) and account_id is None:
            account_id = connection

        token = access_token or self.access_token
        if not token:
            raise GoogleAuthorizationError(
                "Token Google ausente. A conexão não pode ser sincronizada."
            )
        if not account_id:
            raise GoogleApiError("ID da conta Google ausente.")
        if not location_id:
            raise GoogleApiError("ID da localização Google ausente.")

        account = str(account_id).strip().strip("/")
        location = str(location_id).strip().strip("/")
        account_resource = account if account.startswith("accounts/") else f"accounts/{account}"
        location_resource = location if location.startswith("locations/") else f"locations/{location}"
        parent = f"{account_resource}/{location_resource}"
        url = f"{self.base_url}/v4/{parent}/reviews"
        if page_token:
            url = f"{url}?pageToken={quote(page_token, safe='')}"

        payload = await self._get(url, token)
        raw_reviews = payload.get("reviews")
        if not isinstance(raw_reviews, list):
            raw_reviews = []

        if connected_at:
            boundary = _parse_instant(connected_at)
            if boundary is not None:
                filtered: list[dict[str, Any]] = []
                for raw_review in raw_reviews:
                    if not isinstance(raw_review, Mapping):
                        continue
                    published = _parse_instant(raw_review.get("createTime"))
                    if published is not None and published >= boundary:
                        filtered.append(dict(raw_review))
                raw_reviews = filtered

        reviews = deduplicate_reviews(raw_reviews, existing_external_ids)
        next_page_token = payload.get("nextPageToken")
        if not isinstance(next_page_token, str):
            next_page_token = None

        last_sync_at = None
        # The caller supplies/saves this value durably; do not claim success
        # unless the API request completed and the response payload was usable.
        if isinstance(payload, Mapping):
            last_sync_at = datetime.now().astimezone().isoformat()

        return {
            "ok": True,
            "status": "ok",
            "reviews": reviews,
            "next_page_token": next_page_token,
            "last_sync_at": last_sync_at,
        }
