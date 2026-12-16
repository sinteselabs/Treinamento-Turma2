from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from typing import Any, Literal

from app.domain.review_contract import (
    InsufficientScopeError,
    InvalidTokenError,
    ReplyPublishExpiredAuthorizationError,
    ReplyPublishForbiddenError,
    ReplyPublishRateLimitedError,
    ReplyPublishServerError,
    ReplyPublishTimeoutError,
    ReplyPublishWrongReviewError,
    ReviewConnection,
    ReviewContractError,
    ReviewFetchTimeoutError,
    ReviewPage,
)


from app.adapters.synthetic_reviews import SyntheticReviewsAdapter


GOOGLE_SYNTHETIC_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "external_id": "google-sim-001",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Equipe muito atenciosa e ambiente agradável.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintético A",
        "author_external_id": None,
        "published_at": "2026-01-10T14:30:00Z",
        "received_at": "2026-01-10T14:35:00Z",
    },
    {
        "external_id": "google-sim-002",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Ótimo atendimento, mas o tempo de espera poderia ser menor.",
        "rating": 4,
        "recommendation": None,
        "author_label": "Cliente sintético B",
        "author_external_id": None,
        "published_at": "2026-02-11T16:20:00Z",
        "received_at": "2026-02-11T16:25:00Z",
    },
    {
        "external_id": "google-sim-003",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": None,
        "rating": 3,
        "recommendation": None,
        "author_label": "Cliente sintético C",
        "author_external_id": None,
        "published_at": "2026-03-12T18:10:00Z",
        "received_at": "2026-03-12T18:15:00Z",
    },
    {
        "external_id": "google-sim-004",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "O estabelecimento ainda não correspondeu ao que foi prometido.",
        "rating": 1,
        "recommendation": None,
        "author_label": "Cliente sintético D",
        "author_external_id": None,
        "published_at": "2026-04-13T11:40:00Z",
        "received_at": "2026-04-13T11:45:00Z",
    },
    {
        "external_id": "google-sim-005",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "Produto de qualidade e entrega dentro do prazo combinado.",
        "rating": 5,
        "recommendation": None,
        "author_label": "Cliente sintético E",
        "author_external_id": None,
        "published_at": "2026-05-14T09:15:00Z",
        "received_at": "2026-05-14T09:20:00Z",
    },
    {
        "external_id": "google-sim-006",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "A resolução demorou, mas a equipe explicou a situação.",
        "rating": 2,
        "recommendation": None,
        "author_label": "Cliente sintético F",
        "author_external_id": None,
        "published_at": "2026-06-15T12:05:00Z",
        "received_at": "2026-06-15T12:10:00Z",
    },
    # Duplicata deliberada para provar a deduplicação estável.
    {
        "external_id": "google-sim-006",
        "channel": "google",
        "origin": "synthetic",
        "commerce_id": "commerce-synthetic-001",
        "text": "A resolução demorou, mas a equipe explicou a situação.",
        "rating": 2,
        "recommendation": None,
        "author_label": "Cliente sintético F",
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


class GoogleSyntheticTimeoutError(ReplyPublishTimeoutError, ReviewFetchTimeoutError):
    pass


class GoogleSyntheticExpiredAuthorizationError(ReplyPublishExpiredAuthorizationError):
    pass


class GoogleSyntheticWrongReviewError(ReplyPublishWrongReviewError):
    pass


class GoogleSyntheticForbiddenError(ReplyPublishForbiddenError):
    pass


class GoogleSyntheticRateLimitedError(ReplyPublishRateLimitedError):
    pass


class GoogleSyntheticServerError(ReplyPublishServerError):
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

    def __init__(self, scenario: str | None = None) -> None:
        self._reviews = SyntheticReviewsAdapter()
        self._replies: dict[str, GoogleSyntheticReply] = {}
        self._pending_scenarios: dict[str, str] = {}
        self._reply_commerce: dict[str, str] = {}
        self._google_replies: dict[str, dict[str, str] | None] = {}
        self._scenario = scenario

    def fetch_new_reviews(
        self,
        connection: ReviewConnection,
        since_cursor: str | None = None,
        page_size: int | None = None,
        scenario: str | None = None,
    ) -> ReviewPage:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")

        normalized_scenario = scenario if scenario is not None else self._scenario
        if normalized_scenario is not None:
            if not isinstance(normalized_scenario, str):
                raise ReviewContractError("scenario is invalid")
            normalized_scenario = normalized_scenario.strip().lower()
            fetch_scenarios = {
                "invalid_token",
                "insufficient_scope",
                "timeout",
                "success",
            }
            if normalized_scenario not in fetch_scenarios:
                raise ReviewContractError("scenario is unknown")
            if normalized_scenario == "invalid_token":
                raise InvalidTokenError("simulated Google token is invalid")
            if normalized_scenario == "insufficient_scope":
                raise InsufficientScopeError("simulated Google scope is insufficient")
            if normalized_scenario == "timeout":
                raise GoogleSyntheticTimeoutError("simulated Google fetch timed out")

        if page_size is not None:
            if isinstance(page_size, bool) or not isinstance(page_size, int):
                raise ReviewContractError("page_size must be a positive integer")
            if page_size < 1:
                raise ReviewContractError("page_size must be a positive integer")

        if isinstance(since_cursor, str) and since_cursor.startswith("page:"):
            if page_size is None:
                raise ReviewContractError("page cursor requires page_size")
            cursor_rest = since_cursor[len("page:"):]
            start_text, separator, base_since_cursor = cursor_rest.partition(":")
            if not start_text:
                raise ReviewContractError("since_cursor is invalid")
            try:
                start = int(start_text)
            except ValueError as exc:
                raise ReviewContractError("since_cursor is invalid") from exc
            if start < 0:
                raise ReviewContractError("since_cursor is invalid")
            if separator:
                base_since_cursor = base_since_cursor or None
            else:
                base_since_cursor = None
        else:
            start = 0
            base_since_cursor = since_cursor

        page = self._reviews.fetch_new_reviews(
            connection=connection,
            catalog=GOOGLE_SYNTHETIC_CATALOG,
            since_cursor=base_since_cursor,
        )

        if page_size is None:
            return page

        end = start + page_size
        selected = page.reviews[start:end]
        if end < len(page.reviews):
            if base_since_cursor is not None:
                next_cursor = f"page:{end}:{base_since_cursor}"
            else:
                next_cursor = f"page:{end}"
        else:
            next_cursor = page.next_cursor

        return ReviewPage(reviews=selected, next_cursor=next_cursor)

    def publish_reply(
        self,
        connection: ReviewConnection,
        review_external_id: str,
        text: str,
        scenario: str | None = None,
    ) -> GoogleSyntheticReply:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")
        if not connection.commerce_id or not connection.external_account_id:
            raise ReviewContractError("connection fields are required")
        if not isinstance(review_external_id, str) or not review_external_id.strip():
            raise GoogleSyntheticWrongReviewError("review_external_id is required")
        if not isinstance(text, str) or not text.strip():
            raise ReviewContractError("text is required")

        known_review = next(
            (
                raw
                for raw in GOOGLE_SYNTHETIC_CATALOG
                if raw["external_id"] == review_external_id
            ),
            None,
        )
        if known_review is None:
            raise GoogleSyntheticWrongReviewError(
                "review_external_id does not belong to the synthetic catalog"
            )
        if connection.commerce_id != known_review["commerce_id"]:
            raise GoogleSyntheticWrongReviewError(
                "review_external_id does not belong to the connection commerce"
            )

        normalized_scenario = scenario if scenario is not None else self._scenario
        if normalized_scenario is None:
            normalized_scenario = "success"
        if not isinstance(normalized_scenario, str):
            raise ReviewContractError("scenario is invalid")
        normalized_scenario = normalized_scenario.strip().lower()

        publish_scenarios = {
            "success",
            "timeout",
            "timeout_landed",
            "timeout_lost",
            "uncertain",
            "expired_authorization",
            "wrong_review",
            "forbidden",
            "rate_limited",
            "server_error",
        }
        if normalized_scenario not in publish_scenarios:
            raise ReviewContractError("scenario is unknown")

        reply_id = f"google-simulated-reply-{review_external_id}"
        reply_text = text.strip()
        self._pending_scenarios[reply_id] = normalized_scenario
        self._reply_commerce[reply_id] = connection.commerce_id

        if normalized_scenario == "expired_authorization":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="expired_authorization",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticExpiredAuthorizationError(
                "simulated Google authorization is expired"
            )

        if normalized_scenario == "wrong_review":
            raise GoogleSyntheticWrongReviewError(
                "simulated reply cannot be assigned to this review"
            )

        if normalized_scenario == "forbidden":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticForbiddenError("simulated Google returned 403")

        if normalized_scenario == "rate_limited":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticRateLimitedError("simulated Google returned 429")

        if normalized_scenario == "server_error":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="temporary_failure",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            raise GoogleSyntheticServerError("simulated Google returned 5xx")

        if normalized_scenario == "uncertain":
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="uncertain_result",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            self._google_replies[reply_id] = None
            return reply

        if normalized_scenario in ("timeout", "timeout_landed", "timeout_lost"):
            reply = GoogleSyntheticReply(
                reply_id=reply_id,
                review_external_id=review_external_id,
                text=reply_text,
                state="uncertain_result",
                origin="synthetic",
                simulated=True,
                external_reply_id=None,
            )
            self._replies[reply_id] = reply
            if normalized_scenario == "timeout_landed":
                self._google_replies[reply_id] = {
                    "review_external_id": review_external_id,
                    "text": reply_text,
                }
            else:
                self._google_replies[reply_id] = None
            raise GoogleSyntheticTimeoutError(
                "simulated Google publish timed out"
            )

        reply = GoogleSyntheticReply(
            reply_id=reply_id,
            review_external_id=review_external_id,
            text=reply_text,
            state="published",
            origin="synthetic",
            simulated=True,
            external_reply_id=f"google-simulated-external-{review_external_id}",
        )
        self._replies[reply_id] = reply
        self._google_replies[reply_id] = {
            "review_external_id": review_external_id,
            "text": reply_text,
        }
        return reply

    def get_reply(
        self,
        connection: ReviewConnection,
        reply_id: str | GoogleSyntheticReply,
    ) -> GoogleSyntheticReply:
        if not isinstance(connection, ReviewConnection):
            raise ReviewContractError("connection is required")
        if isinstance(reply_id, GoogleSyntheticReply):
            reply_id = reply_id.reply_id
        if not isinstance(reply_id, str) or not reply_id.strip():
            raise ReviewContractError("reply_id is required")

        reply = self._replies.get(reply_id)
        if reply is None:
            raise ReviewContractError("simulated reply was not found")
        if self._reply_commerce.get(reply_id) != connection.commerce_id:
            raise GoogleSyntheticWrongReviewError(
                "reply does not belong to the connection commerce"
            )
        return reply

    def reconcile_reply(
        self,
        connection: ReviewConnection,
        reply_id: str | GoogleSyntheticReply,
    ) -> GoogleSyntheticReply:
        reply = self.get_reply(connection, reply_id)
        scenario = self._pending_scenarios.get(reply.reply_id)

        if reply.state in ("published", "expired_authorization", "temporary_failure"):
            return reply

        if reply.state == "uncertain_result":
            google_reply = self._google_replies.get(reply.reply_id)
            if (
                scenario == "timeout_landed"
                and google_reply is not None
                and google_reply["review_external_id"] == reply.review_external_id
                and google_reply["text"] == reply.text
            ):
                reconciled = GoogleSyntheticReply(
                    reply_id=reply.reply_id,
                    review_external_id=reply.review_external_id,
                    text=reply.text,
                    state="published",
                    origin="synthetic",
                    simulated=True,
                    external_reply_id=(
                        f"google-simulated-external-{reply.review_external_id}"
                    ),
                )
                self._replies[reply.reply_id] = reconciled
                return reconciled
        return reply

    reconcile = reconcile_reply


GoogleSyntheticReviewsAdapter = GoogleSyntheticAdapter
SyntheticGoogleAdapter = GoogleSyntheticAdapter
