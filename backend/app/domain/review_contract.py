from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Mapping, Literal, Any


Channel = Literal["google", "facebook"]
Recommendation = Literal["positive", "negative"]


class ReviewContractError(ValueError):
    pass


@dataclass(frozen=True)
class NormalizedReview:
    external_id: str
    channel: Channel
    text: str | None
    rating: int | None
    recommendation: Recommendation | None
    author_label: str
    published_at: str | None
    received_at: str

    @property
    def external_review_id(self) -> str:
        return self.external_id


def _required_external_id(value: Any) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ReviewContractError("external_id is required")
    return value.strip()


def _normalize_timestamp(value: Any, field_name: str) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str) or not value.strip():
        raise ReviewContractError(f"{field_name} must be a valid ISO-8601 timestamp")

    iso_value = value.strip()
    if iso_value.endswith("Z"):
        iso_value = f"{iso_value[:-1]}+00:00"
    try:
        parsed = datetime.fromisoformat(iso_value)
    except ValueError as exc:
        raise ReviewContractError(
            f"{field_name} must be a valid ISO-8601 timestamp"
        ) from exc
    if parsed.tzinfo is None:
        raise ReviewContractError(
            f"{field_name} must include a timezone"
        )
    return parsed.astimezone(timezone.utc).isoformat(
        timespec="seconds"
    ).replace("+00:00", "Z")


def normalize_review(raw: Mapping[str, Any]) -> NormalizedReview:
    """Normalize a review payload for real or synthetic channel adapters."""
    external_id = _required_external_id(
        raw.get("external_id", raw.get("external_review_id"))
    )

    channel = raw.get("channel")
    if isinstance(channel, str):
        channel = channel.strip().lower()
    if channel not in ("google", "facebook"):
        raise ReviewContractError("channel must be google or facebook")

    text = raw.get("text")
    if text is not None:
        if not isinstance(text, str):
            raise ReviewContractError("text must be a string or null")
        text = text.strip() or None

    rating = raw.get("rating")
    if rating is not None:
        if isinstance(rating, bool) or not isinstance(rating, int):
            raise ReviewContractError("rating must be an integer from 1 to 5")
        if rating < 1 or rating > 5:
            raise ReviewContractError("rating must be an integer from 1 to 5")

    recommendation = raw.get("recommendation")
    if recommendation is not None:
        if isinstance(recommendation, str):
            recommendation = recommendation.strip().lower()
        if recommendation not in ("positive", "negative"):
            raise ReviewContractError(
                "recommendation must be positive or negative"
            )

    author_label = raw.get("author_label")
    if author_label is not None:
        if not isinstance(author_label, str):
            raise ReviewContractError("author_label must be a string")
        author_label = author_label.strip()
    if not author_label:
        author_label = "Autor sintetico"

    published_at = _normalize_timestamp(
        raw.get("published_at"), "published_at"
    )
    received_at = _normalize_timestamp(
        raw.get("received_at"), "received_at"
    )
    if received_at is None:
        raise ReviewContractError("received_at is required")

    if channel == "google" and recommendation is not None:
        raise ReviewContractError(
            "google reviews do not use recommendation"
        )
    if channel == "facebook" and rating is not None:
        raise ReviewContractError(
            "facebook reviews do not use rating"
        )

    return NormalizedReview(
        external_id=external_id,
        channel=channel,
        text=text,
        rating=rating,
        recommendation=recommendation,
        author_label=author_label,
        published_at=published_at,
        received_at=received_at,
    )
