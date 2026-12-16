from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal, Mapping


Channel = Literal["google", "facebook"]
Origin = Literal["synthetic", "live"]
Recommendation = Literal["positive", "negative"]


class ReviewContractError(ValueError):
    pass


class ReviewFetchError(ReviewContractError):
    pass


class InvalidTokenError(ReviewFetchError):
    pass


class InsufficientScopeError(ReviewFetchError):
    pass


class ReviewFetchTimeoutError(ReviewFetchError):
    pass


class ReviewConflictError(ReviewContractError):
    pass


class ReplyPublishError(ReviewContractError):
    pass


class ReplyPublishTimeoutError(ReplyPublishError):
    pass


class ReplyPublishExpiredAuthorizationError(ReplyPublishError):
    pass


class ReplyPublishForbiddenError(ReplyPublishError):
    pass


class ReplyPublishRateLimitedError(ReplyPublishError):
    pass


class ReplyPublishServerError(ReplyPublishError):
    pass


class ReplyPublishWrongReviewError(ReplyPublishError):
    pass


@dataclass(frozen=True)
class ReviewConnection:
    commerce_id: str
    external_account_id: str


@dataclass(frozen=True)
class ReviewPage:
    reviews: list["NormalizedReview"]
    next_cursor: str | None


@dataclass(frozen=True)
class NormalizedReview:
    external_id: str
    channel: Channel
    origin: Origin
    text: str | None
    rating: int | None
    recommendation: Recommendation | None
    author_label: str | None
    author_external_id: str | None
    commerce_id: str | None
    published_at: str | None
    received_at: str

    @property
    def external_review_id(self) -> str:
        return self.external_id


def _required_external_id(value: Any) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ReviewContractError("external_id is required")
    return value.strip()


def _optional_string(raw: Mapping[str, Any], field_name: str) -> str | None:
    value = raw.get(field_name)
    if value is None:
        return None
    if not isinstance(value, str):
        raise ReviewContractError(f"{field_name} must be a string or null")
    value = value.strip()
    return value or None


def normalize_timestamp(value: Any, field_name: str = "timestamp") -> str | None:
    if value is None:
        return None
    if not isinstance(value, str) or not value.strip():
        raise ReviewContractError(f"{field_name} must be a valid ISO-8601 timestamp")

    iso_value = value.strip()
    if iso_value.endswith("Z"):
        iso_value = f"{iso_value[:-1]}+00:00"
    try:
        parsed = datetime.fromisoformat(iso_value)
        if parsed.tzinfo is None:
            raise ReviewContractError(f"{field_name} must include a timezone")
        normalized = parsed.astimezone(timezone.utc).isoformat(
            timespec="microseconds"
        )
        normalized = normalized.replace(".000000+00:00", "Z")
        normalized = normalized.replace("+00:00", "Z")
        return normalized
    except ReviewContractError:
        raise
    except (ValueError, OverflowError) as exc:
        raise ReviewContractError(
            f"{field_name} must be a valid ISO-8601 timestamp"
        ) from exc


def normalize_review(raw: Mapping[str, Any]) -> NormalizedReview:
    """Normalize a review payload for a real or synthetic channel adapter."""
    external_id = _required_external_id(
        raw.get("external_id", raw.get("external_review_id"))
    )

    channel = raw.get("channel")
    if isinstance(channel, str):
        channel = channel.strip().lower()
    if channel not in ("google", "facebook"):
        raise ReviewContractError("channel must be google or facebook")

    origin = raw.get("origin")
    if origin not in ("synthetic", "live"):
        raise ReviewContractError("origin must be synthetic or live")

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
            raise ReviewContractError("recommendation must be positive or negative")

    author_label = _optional_string(raw, "author_label")
    author_external_id = _optional_string(raw, "author_external_id")
    commerce_id = _optional_string(raw, "commerce_id")

    published_at = normalize_timestamp(raw.get("published_at"), "published_at")
    received_at = normalize_timestamp(raw.get("received_at"), "received_at")
    if received_at is None:
        raise ReviewContractError("received_at is required")

    if channel == "google" and recommendation is not None:
        raise ReviewContractError("google reviews do not use recommendation")
    if channel == "facebook" and rating is not None:
        raise ReviewContractError("facebook reviews do not use rating")

    return NormalizedReview(
        external_id=external_id,
        channel=channel,
        origin=origin,
        text=text,
        rating=rating,
        recommendation=recommendation,
        author_label=author_label,
        author_external_id=author_external_id,
        commerce_id=commerce_id,
        published_at=published_at,
        received_at=received_at,
    )
