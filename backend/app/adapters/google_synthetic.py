from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from typing import Any, Literal

from app.domain.review_contract import (
    ReviewConnection,
    ReviewContractError,
    ReviewPage,
)

from app.adapters.synthetic_reviews import SyntheticReviewsAdapter


GOOGLE_SYNTHETIC_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "external_id": "google-synthetic-001",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Equipe muito atenciosa e ambiente agradavel.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintetico A",
        "author_external_id": None,
        "published_at": "2026-01-10T14:30:00Z",
        "received_at": "2026-01-10T14:35:00Z",
    },
    {
        "external_id": "google-synthetic-002",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Otimo atendimento, mas o tempo de espera poderia ser menor.",
        "rating": 4,
        "recommendation": None,
        "author_label": "Cliente sintetico B",
        "author_external_id": None,
        "published_at": "2026-02-11T16:20:00Z",
        "received_at": "2026-02-11T16:25:00Z",
    },
    {
        "external_id": "google-synthetic-003",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": None,
        "rating": 3,
        "recommendation": None,
        "author_label": "Cliente sintetico C",
        "author_external_id": None,
        "published_at": "2026-03-12T18:10:00Z",
        "received_at": "2026-03-12T18:15:00Z",
    },
    {
        "external_id": "google-synthetic-004",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Estabelecimento ainda nao correspondeu ao que foi prometido.",
        "rating": 1,
        "recommendation": None,
        "author_label": "Cliente sintetico D",
        "author_external_id": None,
        "published_at": "2026-04-13T11:40:00Z",
        "received_at": "2026-04-13T11:45:00Z",
    },
    {
        "external_id": "google-synthetic-005",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Produto de qualidade e entrega dentro do prazo combinado.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintetico E",
        "author_external_id": None,
        "published_at": "2026-05-14T09:15:00Z",
        "received_at": "2026-05-14T09:20:00Z",
    },
    {
        "external_id": "google-synthetic-006",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "A resolucao demorou, mas a equipe explicou a situacao.",
        "rating": 2,
        "recommendation": None,
        "author_label": "Cliente sintetico F",
        "author_external_id": None,
        "published_at": "2026-06-15T12:05:00Z",
        "received_at": "2026-06-15T12:10:00Z",
    },
    # Duplicate used to prove the adapter keeps one stable normalized record.
    {
        "external_id": "google-synthetic-006",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "A resolucao demorou, mas a equipe explicou a situacao.",
        "rating": 2,
        "recommendation": None,
        "author_label": "Cliente sintetico F",
        "author_external_id": None,
        "published_at": "2026-06-15T12:05:00Z",
        "received_at": "2026-06-15T12:10:00Z",
    },
)


SyntheticReplyState = Literal[
    "published",
    "temporary_failure",
    "uncertain_result",
    "expired_authorization",
]


class GoogleSyntheticTimeoutError(ReviewContractError):
    pass


class GoogleSyntheticExpiredAuthorizationError(ReviewContractError):
    pass


class GoogleSyntheticWrongReviewError(ReviewContractError):
    pass


@dataclass(frozen=True)
class GoogleSyntheticReply(Mapping[str, Any]):
    reply_id: str
    review_external_id: str
    text: str
    state: SyntheticReplyState
    origin: Literal["synthetic"]
    simulated: bool
    external_reply_id: str | None

    @property
    def status(self) -> SyntheticReplyState:
        return self.state

    def to_dict(self) -> dict[str, Any]:
        return {
            "reply_id": self.reply_id,
            "review_external_id": self.review_external_id,
            "text": self.text,
            "state": self.state,
            "origin": self.origin,
            "simulated": self.simulated,
            "external_reply_id": self.external_reply_id,
        }

    def __getitem__(self, key: str) -> Any:
        return self.to_dict()[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self.to_dict())

    def __len__(self) -> int:
        return len(self.to_dict())


class GoogleSyntheticAdapter:
    """Deterministic Google simulator; never performs network or external publication."""

    def __init__(self) -> None:
        self._reviews = SyntheticReviewsAdapter()
        self._replies: dict[str, GoogleSyntheticReply] = {}
        self._pending_scenarios: dict[str, str] = {}

    def fetch_new_reviews(
        self,
        connection: ReviewConnection,
        since_cursor: str | None = None,
        page_size: int | None = None,
    ) -> ReviewPage:
        base_since_cursor = since_cursor
        if isinstance(since_cursor, str) and since_cursor.startswith("page:"):
            cursor_parts = since_cursor.split(":", 2)
            base_since_cursor = (
                cursor_parts[2] if len(cursor_parts) == 3 else None
            )
        page = self._reviews.fetch_new_reviews(
            connection=connection,
            catalog=GOOGLE_SYNTHETIC_CATALOG,
            since_cursor=base_since_cursor,
        )
        if page_size is not None:
            if isinstance(page_size, bool) or not isinstance(page_size, int):
                raise ReviewContractError("page_size must be a positive integer")
            if page_size < 1:
                raise ReviewContractError("page_size must be a positive integer")

        if page_size is None:
            return page

        start = 0
        if isinstance(since_cursor, str) and since_cursor.startswith("page:"):
            try:
                start = int(since_cursor.split(":", 2)[1])
            except ValueError as exc:
                raise ReviewContractError("since_cursor is invalid") from exc
            if start < 0:
                raise ReviewContractError("since_cursor is invalid")
        end = start + page_size
        selected = page.reviews[start:end]
        if end < len(page.reviews):
            if base_since_cursor is not None:
                next_cursor = f"page:{end}:{base_since_cursor}"
            else:
                next_cursor = f"page:{end}"
        else:
            next_cursor = None
        return ReviewPage(reviews=selected, next_cursor=next_cursor)

    def publish_reply(
        self,
        connection: ReviewConnection | None = None,
        review_external_id: str | None = None,
        text: str | None = None,
        scenario: str = "success",
        *,
        review_id: str | None = None,
    ) -> GoogleSyntheticReply:
        review_external_id = review_external_id or review_id
        if not isinstance(review_external_id, str) or not review_external_id.strip():
            raise GoogleSyntheticWrongReviewError("review_external_id is required")
        if not isinstance(text, str) or not text.strip():
            raise ReviewContractError("text is required")

        if connection is not None and not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is invalid")

        known_reviews = {
            raw["external_id"]: raw
            for raw in GOOGLE_SYNTHETIC_CATALOG
            if raw["channel"] == "google"
            and raw["origin"] == "synthetic"
        }
        known_review = known_reviews.get(review_external_id)
        if known_review is None:
            raise GoogleSyntheticWrongReviewError(
                "review_external_id does not belong to the synthetic catalog"
            )
        if (
            connection is not None
            and connection.commerce_id != known_review["commerce_id"]
        ):
            raise GoogleSyntheticWrongReviewError(
                "review_external_id does not belong to the connection commerce"
            )

        reply_id = f"google-synthetic-reply-{review_external_id}"
        normalized_scenario = scenario.strip().lower()
        self._pending_scenarios[reply_id] = normalized_scenario

        if normalized_scenario in ("expired_authorization", "expired"):
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=text.strip(),
                state="expired_authorization",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            raise GoogleSyntheticExpiredAuthorizationError(
                "simulated Google authorization is expired"
            )

        if normalized_scenario in ("wrong_review", "wrong"):
            raise GoogleSyntheticWrongReviewError(
                "simulated reply cannot be assigned to this review"
            )

        if normalized_scenario in ("timeout", "temporary_failure"):
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=text.strip(),
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            raise GoogleSyntheticTimeoutError(
                "simulated Google publish timed out"
            )

        if normalized_scenario in (
            "uncertain",
            "uncertain_confirmation",
            "uncertain_confirmed",
        ):
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=text.strip(),
                state="uncertain_result",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            return reply

        reply = GoogleSyntheticReply(
            reply_id=reply_id,
            review_external_id=review_external_id,
            text=text.strip(),
            state="published",
            origin="synthetic",
            simulated=True,
            external_reply_id=f"google-synthetic-external-{review_external_id}",
        )
        self._replies[reply_id] = reply
        return reply

    def get_reply(
        self,
        reply_id: str | GoogleSyntheticReply | ReviewConnection | None = None,
        *args: Any,
        review_external_id: str | None = None,
    ) -> GoogleSyntheticReply:
        if isinstance(reply_id, GoogleSyntheticReply):
            reply_id = reply_id.reply_id
        elif isinstance(reply_id, ReviewConnection):
            if args:
                reply_id = args[0]
        elif isinstance(reply_id, str) and args:
            reply_candidate = args[0]
            if isinstance(reply_candidate, str):
                reply_id = reply_candidate
        if reply_id is None and review_external_id:
            reply_id = f"google-synthetic-reply-{review_external_id}"
        elif isinstance(reply_id, str) and reply_id.startswith("google-synthetic-") \
                and not reply_id.startswith("google-synthetic-reply-"):
            reply_id = f"google-synthetic-reply-{reply_id}"
        if not isinstance(reply_id, str):
            raise ReviewContractError("reply_id is required")
        reply = self._replies.get(reply_id)
        if reply is None:
            raise ReviewContractError("simulated reply was not found")
        return reply

    def reconcile_reply(
        self,
        reply_id: str | GoogleSyntheticReply,
        *,
        confirmed: bool | None = None,
    ) -> GoogleSyntheticReply:
        if isinstance(reply_id, GoogleSyntheticReply):
            reply_id = reply_id.reply_id
        reply = self.get_reply(reply_id)

        scenario = self._pending_scenarios.get(reply_id)
        if reply.state in ("published", "expired_authorization"):
            return reply
        if reply.state == "temporary_failure":
            return reply
        if reply.state == "uncertain_result":
            if confirmed is True or scenario == "uncertain_confirmed":
                reconciled = GoogleSyntheticReply(
                    reply_id=reply.reply_id,
                    review_external_id=reply.review_external_id,
                    text=reply.text,
                    state="published",
                    origin="synthetic",
                    simulated=True,
                    external_reply_id=(
                        f"google-synthetic-external-{reply.review_external_id}"
                    ),
                )
                self._replies[reply_id] = reconciled
                return reconciled
        return reply

    reconcile = reconcile_reply


GoogleSyntheticReviewsAdapter = GoogleSyntheticAdapter
SyntheticGoogleAdapter = GoogleSyntheticAdapter
