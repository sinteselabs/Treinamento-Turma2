"""Meta Graph adapter for reading Facebook Page recommendations.

Tarefa: 02-03 (Issue #6) · Origem: FR-05, UC-02, D-001, T-007.
This adapter is isolated from HTTP entrypoints and accepts injected request
callables so unit tests do not need Meta credentials.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Iterable, Mapping
from datetime import datetime, timezone
from typing import Any
HttpGet = Callable[..., Any]


class MetaAdapterError(RuntimeError):
    """Base class for failures reported by the Meta adapter."""


class MetaAuthorizationError(MetaAdapterError):
    """The Page token is invalid, expired, revoked, or lacks a required scope."""


class MetaAPIError(MetaAdapterError):
    """Meta returned an API, network, or malformed response failure."""


def _parse_datetime(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _format_datetime(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def normalize_meta_recommendation(raw: Mapping[str, Any]) -> dict[str, Any] | None:
    """Convert a Graph recommendation to the local review contract."""
    open_graph_story = raw.get("open_graph_story")
    story_id = open_graph_story.get("id") if isinstance(open_graph_story, Mapping) else None

    external_id = raw.get("recommendation_id") or raw.get("id") or story_id
    if external_id is None or not str(external_id).strip():
        return None

    reviewer = raw.get("reviewer")
    if not isinstance(reviewer, Mapping):
        reviewer = raw.get("from") if isinstance(raw.get("from"), Mapping) else {}

    recommendation_type = raw.get("recommendation_type")
    if isinstance(recommendation_type, str):
        recommendation_type = recommendation_type.strip().lower()
    if recommendation_type not in {"positive", "negative"}:
        recommendation_type = None

    rating = raw.get("rating")
    if isinstance(rating, bool):
        rating = None
    elif isinstance(rating, (int, float)):
        rating = int(rating) if float(rating).is_integer() else None
        if rating is not None and not 1 <= rating <= 5:
            rating = None
    else:
        rating = None

    created_at = _parse_datetime(raw.get("created_time"))
    text = raw.get("review_text")
    if text is not None and not isinstance(text, str):
        text = str(text)
    if text is not None:
        text = text.strip() or None

    return {
        "external_review_id": str(external_id).strip(),
        "author_name": reviewer.get("name"),
        "author_external_id": (
            str(reviewer["id"]).strip()
            if reviewer.get("id") is not None and str(reviewer["id"]).strip()
            else None
        ),
        "rating": rating,
        "recommendation_type": recommendation_type,
        "review_text": text,
        "published_at": _format_datetime(created_at) if created_at else None,
    }


def deduplicate_recommendations(
    recommendations: Iterable[Mapping[str, Any]],
    *,
    seen_external_ids: Iterable[str] | None = None,
) -> list[dict[str, Any]]:
    """Normalize recommendations and remove repeated external IDs."""
    seen = {str(item).strip() for item in (seen_external_ids or ()) if str(item).strip()}
    normalized: list[dict[str, Any]] = []

    for raw in recommendations:
        review = normalize_meta_recommendation(raw)
        if review is None:
            continue
        external_id = review["external_review_id"]
        if external_id in seen:
            continue
        seen.add(external_id)
        normalized.append(review)

    return normalized


def _graph_error(payload: Mapping[str, Any]) -> tuple[str, str | None]:
    error = payload.get("error")
    if not isinstance(error, Mapping):
        return "Meta respondeu com um erro.", None
    message = str(error.get("message") or "Meta respondeu com um erro.")
    code = error.get("code")
    error_subcode = error.get("error_subcode")
    for value in (code, error_subcode):
        if value is not None:
            return message, str(value)
    return message, None


def _raise_graph_error(status_code: int, payload: Mapping[str, Any]) -> None:
    message, code = _graph_error(payload)
    authorization_codes = {"102", "190", "10", "200", "2500"}
    insufficient_scope = any(
        marker in message.lower()
        for marker in ("invalid oauth", "access token", "permission", "scope")
    )
    if status_code in {401, 403} or code in authorization_codes or insufficient_scope:
        raise MetaAuthorizationError(
            f"Falha de autorização da Página Meta: {message}"
        )
    raise MetaAPIError(f"Falha da API Meta ({status_code}): {message}")


async def _default_http_get(url: str, *, params: Mapping[str, Any]) -> Any:
    try:
        import httpx
    except ImportError as exc:
        raise MetaAPIError("O cliente HTTP não está disponível.") from exc

    async with httpx.AsyncClient(timeout=15.0) as client:
        return await client.get(url, params=params)


async def _call_get(http_get: HttpGet, url: str, params: Mapping[str, Any]) -> Any:
    result = http_get(url, params=params)
    if isinstance(result, Awaitable):
        result = await result
    return result


def _response_payload(response: Any) -> Mapping[str, Any]:
    if isinstance(response, Mapping):
        return response
    payload_method = getattr(response, "json", None)
    if callable(payload_method):
        try:
            payload = payload_method()
        except Exception as exc:
            raise MetaAPIError("Resposta da API Meta não contém JSON válido.") from exc
        if isinstance(payload, Mapping):
            return payload
    raise MetaAPIError("Resposta da API Meta não contém JSON válido.")


def _response_status(response: Any) -> int:
    if isinstance(response, Mapping):
        status = response.get("status_code", 200)
        return int(status if status is not None else 200)
    status = getattr(response, "status_code", 200)
    return int(status if status is not None else 200)


class MetaAdapter:
    def __init__(
        self,
        page_id: str,
        access_token: str,
        *,
        http_get: HttpGet | None = None,
    ) -> None:
        if not page_id or not str(page_id).strip():
            raise ValueError("page_id is required")
        if not access_token or not str(access_token).strip():
            raise MetaAuthorizationError("Token de acesso da Página Meta não informado.")
        self.page_id = str(page_id).strip()
        self.access_token = str(access_token).strip()
        self.http_get = http_get or _default_http_get

    async def fetch_new_reviews(
        self,
        *,
        connected_at: str | datetime | None = None,
        limit: int = 100,
        seen_external_ids: Iterable[str] | None = None,
    ) -> list[dict[str, Any]]:
        if limit < 1:
            raise ValueError("limit must be at least 1")

        connected_since = (
            connected_at
            if isinstance(connected_at, datetime)
            else _parse_datetime(connected_at)
        )
        if connected_at is not None and connected_since is None:
            raise ValueError("connected_at must be a valid datetime")
        if isinstance(connected_since, datetime) and connected_since.tzinfo is None:
            connected_since = connected_since.replace(tzinfo=timezone.utc)
        if isinstance(connected_since, datetime):
            connected_since = connected_since.astimezone(timezone.utc)

        seen = {str(item).strip() for item in (seen_external_ids or ()) if str(item).strip()}
        normalized: list[dict[str, Any]] = []
        next_url: str | None = f"https://graph.facebook.com/v20.0/{self.page_id}/ratings"
        params: Mapping[str, Any] = {
            "access_token": self.access_token,
            "fields": "id,created_time,review_text,recommendation_type,reviewer,open_graph_story",
            "limit": limit,
        }

        while next_url:
            try:
                response = await _call_get(self.http_get, next_url, params)
            except MetaAuthorizationError:
                raise
            except Exception as exc:
                raise MetaAPIError(f"Falha de rede ao consultar a API Meta: {exc}") from exc

            status_code = _response_status(response)
            payload = _response_payload(response)
            if status_code >= 400 or "error" in payload:
                _raise_graph_error(status_code, payload)

            data = payload.get("data")
            if not isinstance(data, list):
                raise MetaAPIError("Resposta da API Meta não contém a lista data.")

            for raw in data:
                if not isinstance(raw, Mapping):
                    continue
                review = normalize_meta_recommendation(raw)
                if review is None:
                    continue

                created_at = _parse_datetime(
                    raw.get("created_time")
                )
                if connected_since is not None and (
                    created_at is None or created_at <= connected_since
                ):
                    continue

                external_id = review["external_review_id"]
                if external_id in seen:
                    continue
                seen.add(external_id)
                normalized.append(review)

            paging = payload.get("paging")
            if not isinstance(paging, Mapping):
                break
            next_url = paging.get("next")
            params = {}
            if not isinstance(next_url, str) or not next_url:
                break

        return normalized


async def fetch_new_reviews(
    page_id: str,
    access_token: str,
    *,
    connected_at: str | datetime | None = None,
    limit: int = 100,
    seen_external_ids: Iterable[str] | None = None,
    http_get: HttpGet | None = None,
) -> list[dict[str, Any]]:
    """Convenience function for fetching and normalizing Meta recommendations."""
    adapter = MetaAdapter(page_id, access_token, http_get=http_get)
    return await adapter.fetch_new_reviews(
        connected_at=connected_at,
        limit=limit,
        seen_external_ids=seen_external_ids,
    )
