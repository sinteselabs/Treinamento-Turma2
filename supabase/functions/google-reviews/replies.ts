// 02-02 · D-008: simulated reply to a synthetic Google review.
// Mirrors Business Profile `PUT .../reviews/{id}/reply` (scope business.manage): one reply
// per review, no idempotency key; the review itself carries the reply (`reviewReply`).
// No HTTP route on purpose (D-007): callers are tests and, later, the 04-02 worker.
import {
  fetch_new_reviews, RateLimitedError, type ReviewConnection, ReviewContractError,
  ReviewFetchError, ReviewFetchTimeoutError, TokenExpiredError,
} from "./index.ts"

export class ReplyNotFoundError extends ReviewContractError {
  override name = "ReplyNotFoundError"
}
// The review already has a different reply. Changing it is an edit (UC-04), not a publish.
export class ReplyConflictError extends ReviewContractError {
  override name = "ReplyConflictError"
}

export type GoogleReply = {
  review_external_id: string
  text: string
  mode: "simulated"
  origin: "synthetic"
  externally_published: false // D-008: never a real Google publication
  confirmed_at: string
}

/** Simulator state: the "Google" side. Persisted reply state lives in `responses` (04-02). */
export type GoogleReplyStore = Map<string, GoogleReply>

// confirmed: write + confirmation. timeout_after_write: written, caller sees a timeout.
// timeout_before_write: nothing written, caller sees a timeout. Others: failure before writing.
export type PublishOutcome =
  | "confirmed" | "timeout_after_write" | "timeout_before_write"
  | "token_expired" | "rate_limited" | "server_error"

const MAX_REPLY_BYTES = 4096 // Business Profile limit for reviewReply.comment

function key(connection: ReviewConnection, reviewExternalId: string) {
  return `${connection.commerce_id}\0${connection.external_account_id}\0${reviewExternalId}`
}

export function publish_reply(
  options: { connection: ReviewConnection; review_external_id: string; text: string; outcome?: PublishOutcome; catalog?: Record<string, unknown>[] },
  store: GoogleReplyStore,
): GoogleReply {
  const { connection, outcome = "confirmed" } = options
  const text = options.text?.trim()
  if (!text || new TextEncoder().encode(text).length > MAX_REPLY_BYTES) {
    throw new ReviewContractError("reply text must have 1 to 4096 bytes")
  }

  // Reading validates mode, token and account, and gives the reviews this connection may
  // answer (same commerce, published after connected_at).
  // ponytail: one 100-item page; paginate with next_cursor if the catalog grows.
  const eligible = fetch_new_reviews(connection, { page_size: 100 }, null, null, options.catalog).reviews
  if (!eligible.some((review) => review.external_id === options.review_external_id)) {
    throw new ReplyNotFoundError("review not found for this connection")
  }

  const existing = store.get(key(connection, options.review_external_id))
  if (existing) {
    // A retry with the same text is the same reply: return it instead of a second one (T-009).
    if (existing.text !== text) throw new ReplyConflictError("review already has another reply")
    return existing
  }

  if (outcome === "timeout_before_write") throw new ReviewFetchTimeoutError("simulated Google reply timed out")
  if (outcome === "token_expired") throw new TokenExpiredError()
  if (outcome === "rate_limited") throw new RateLimitedError()
  if (outcome === "server_error") throw new ReviewFetchError("simulated Google server error")

  const reply: GoogleReply = {
    review_external_id: options.review_external_id,
    text,
    mode: "simulated",
    origin: "synthetic",
    externally_published: false,
    confirmed_at: new Date().toISOString(),
  }
  store.set(key(connection, options.review_external_id), reply)
  if (outcome === "timeout_after_write") throw new ReviewFetchTimeoutError("simulated Google reply timed out")
  return reply
}

/** Reconciliation: reads the review's reply, as GET .../reviews/{id} returns reviewReply. */
export function get_reply(
  options: { connection: ReviewConnection; review_external_id: string; catalog?: Record<string, unknown>[] },
  store: GoogleReplyStore,
): GoogleReply {
  fetch_new_reviews(options.connection, { page_size: 1 }, null, null, options.catalog) // validates token and account
  const reply = store.get(key(options.connection, options.review_external_id))
  if (!reply) throw new ReplyNotFoundError("no reply for this review")
  return reply
}
