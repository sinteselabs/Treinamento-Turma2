export type Channel = "google" | "facebook"
export type Origin = "synthetic" | "live"
export type Recommendation = "positive" | "negative"

export interface ReviewConnection {
  commerce_id: string
  external_account_id: string
  access_token?: string
  connected_at: string
  mode?: "simulated" | "real"
}

export interface NormalizedReview {
  external_id: string
  external_review_id: string
  channel: Channel
  origin: Origin
  text: string | null
  rating: number | null
  recommendation: Recommendation | null
  author_label: string | null
  author_external_id: string | null
  commerce_id: string | null
  published_at: string | null
  received_at: string
}

export interface ReviewPage {
  reviews: NormalizedReview[]
  next_cursor: string | null
}

export class ReviewContractError extends Error {}
export class ReviewFetchError extends ReviewContractError {}
export class InvalidTokenError extends ReviewFetchError {
  override name = "InvalidTokenError"
}
export class InsufficientScopeError extends ReviewFetchError {
  override name = "InsufficientScopeError"
}
export class ReviewFetchTimeoutError extends ReviewFetchError {
  override name = "ReviewFetchTimeoutError"
}
export class TokenExpiredError extends ReviewFetchError {}
export class RateLimitedError extends ReviewFetchError {}

export interface FetchOptions {
  since_cursor?: string | null
  page_size?: number | null
  scenario?: string | null
}

export const GOOGLE_SYNTHETIC_CATALOG: Record<string, unknown>[] = [
  { external_id: "google-sim-001", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "Equipe muito atenciosa e ambiente agradável.", rating: 5, recommendation: null, author_label: "Cliente sintético A", author_external_id: null, published_at: "2026-01-10T14:30:00Z", received_at: "2026-01-10T14:35:00Z" },
  { external_id: "google-sim-002", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "Ótimo atendimento, mas o tempo de espera poderia ser menor.", rating: 4, recommendation: null, author_label: "Cliente sintético B", author_external_id: null, published_at: "2026-02-11T16:20:00Z", received_at: "2026-02-11T16:25:00Z" },
  { external_id: "google-sim-003", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: null, rating: 3, recommendation: null, author_label: "Cliente sintético C", author_external_id: null, published_at: "2026-03-12T18:10:00Z", received_at: "2026-03-12T18:15:00Z" },
  { external_id: "google-sim-004", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "O estabelecimento ainda não correspondeu ao que foi prometido.", rating: 1, recommendation: null, author_label: "Cliente sintético D", author_external_id: null, published_at: "2026-04-13T11:40:00Z", received_at: "2026-04-13T11:45:00Z" },
  { external_id: "google-sim-005", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "Produto de qualidade e entrega dentro do prazo combinado.", rating: 5, recommendation: null, author_label: "Cliente sintético E", author_external_id: null, published_at: "2026-05-14T09:15:00Z", received_at: "2026-05-14T09:20:00Z" },
  { external_id: "google-sim-006", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "A resolução demorou, mas a equipe explicou a situação.", rating: 2, recommendation: null, author_label: "Cliente sintético F", author_external_id: null, published_at: "2026-06-15T12:05:00Z", received_at: "2026-06-15T12:10:00Z" },
  { external_id: "google-sim-006", channel: "google", origin: "synthetic", commerce_id: "commerce-synthetic-001", text: "A resolução demorou, mas a equipe explicou a situação.", rating: 2, recommendation: null, author_label: "Cliente sintético F", author_external_id: null, published_at: "2026-06-15T12:05:00Z", received_at: "2026-06-15T12:10:00Z" },
]

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ReviewContractError(`${name} is required`)
  }
  return value.trim()
}

function optionalString(value: unknown, name: string): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== "string") {
    throw new ReviewContractError(`${name} must be a string or null`)
  }
  return value.trim() || null
}

export function normalizeTimestamp(value: unknown, name = "timestamp"): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== "string" || value.trim() === "") {
    throw new ReviewContractError(`${name} must be a valid ISO-8601 timestamp`)
  }
  const text = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/i.test(text)) {
    throw new ReviewContractError(`${name} must include a timezone`)
  }
  const date = new Date(text)
  const day = new Date(text.slice(0, 10))
  if (isNaN(date.getTime()) || isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== text.slice(0, 10)) {
    throw new ReviewContractError(`${name} must be a valid ISO-8601 timestamp`)
  }
  const fraction = (text.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0")
  return date.toISOString().slice(0, 19) + (fraction === "000000" ? "Z" : `.${fraction}Z`)
}

// PostgreSQL retains microseconds. Compare normalized UTC values at fixed precision.
function timeKey(utc: string): string {
  return utc.includes(".") ? utc : utc.replace("Z", ".000000Z")
}

export function normalizeReview(raw: Record<string, unknown>): NormalizedReview {
  const rawExternalId = raw.external_id ?? raw.external_review_id
  const externalId = requiredString(rawExternalId, "external_id")
  if (raw.channel !== "google" || raw.origin !== "synthetic" || raw.recommendation != null) {
    throw new ReviewContractError("expected synthetic Google review")
  }
  const rating = raw.rating ?? null
  if (rating !== null && (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5)) {
    throw new ReviewContractError("rating must be an integer from 1 to 5")
  }
  const receivedAt = normalizeTimestamp(raw.received_at, "received_at")
  if (receivedAt === null) throw new ReviewContractError("received_at is required")
  return {
    external_id: externalId,
    external_review_id: externalId,
    channel: "google",
    origin: "synthetic",
    text: optionalString(raw.text, "text"),
    rating,
    recommendation: null,
    author_label: optionalString(raw.author_label, "author_label"),
    author_external_id: optionalString(raw.author_external_id, "author_external_id"),
    commerce_id: optionalString(raw.commerce_id, "commerce_id"),
    published_at: normalizeTimestamp(raw.published_at, "published_at"),
    received_at: receivedAt,
  }
}

export function deduplicateReviews(reviews: Iterable<NormalizedReview>): NormalizedReview[] {
  const unique = new Map<string, NormalizedReview>()
  for (const review of reviews) {
    const key = JSON.stringify([review.commerce_id, review.channel, review.origin, review.external_id])
    const current = unique.get(key)
    if (!current || timeKey(review.received_at) > timeKey(current.received_at)) unique.set(key, review)
  }
  return [...unique.values()].sort((a, b) =>
    timeKey(a.received_at).localeCompare(timeKey(b.received_at)) || a.external_id.localeCompare(b.external_id)
  )
}

export function fetch_new_reviews(
  connection: ReviewConnection,
  sinceCursorOrOptions: string | FetchOptions | null = null,
  pageSizeArg: number | null = null,
  scenarioArg: string | null = null,
): ReviewPage {
  if (!connection || typeof connection !== "object") throw new ReviewContractError("connection is required")
  requiredString(connection.commerce_id, "commerce_id")
  if (connection.external_account_id !== "account-synthetic-google") throw new InsufficientScopeError()
  if (connection.access_token !== undefined && connection.access_token !== "valid-synthetic-token") throw new InvalidTokenError()

  if (connection.mode !== undefined && connection.mode !== "simulated") throw new ReviewContractError("invalid mode")
  const options: FetchOptions = typeof sinceCursorOrOptions === "string" || sinceCursorOrOptions === null
    ? { since_cursor: sinceCursorOrOptions, page_size: pageSizeArg, scenario: scenarioArg }
    : sinceCursorOrOptions
  const scenario = options.scenario ?? "success"
  if (scenario === "token_expired") throw new TokenExpiredError()
  if (scenario === "rate_limited") throw new RateLimitedError()
  if (scenario === "invalid_token") throw new InvalidTokenError("simulated Google token is invalid")
  if (scenario === "insufficient_scope") throw new InsufficientScopeError("simulated Google scope is insufficient")
  if (scenario === "timeout") throw new ReviewFetchTimeoutError("simulated Google fetch timed out")
  if (scenario !== "success") throw new ReviewContractError("unknown scenario")

  const connectedAt = normalizeTimestamp(connection.connected_at, "connected_at")
  if (!connectedAt) throw new ReviewContractError("connected_at is required")
  const pageSize = options.page_size ?? null
  if (pageSize !== null && (!Number.isSafeInteger(pageSize) || pageSize < 1)) {
    throw new ReviewContractError("page_size must be a positive integer")
  }
  const cursor = options.since_cursor ?? null
  if (cursor !== null && typeof cursor !== "string") throw new ReviewContractError("invalid cursor")
  // Opaque position by reception time and ID. Also accept an initial ISO watermark.
  const position = cursor?.match(/^google:(google-sim-\d+):(.+)$/)
  const since = normalizeTimestamp(position?.[2] ?? cursor, "since_cursor")
  const candidates = GOOGLE_SYNTHETIC_CATALOG.map(normalizeReview).filter((review) => {
    if (review.commerce_id !== connection.commerce_id) throw new ReviewContractError("commerce mismatch")
    if (timeKey(review.published_at ?? review.received_at) <= timeKey(connectedAt)) return false
    if (!since) return true
    const order = timeKey(review.received_at).localeCompare(timeKey(since))
    return order > 0 || (order === 0 && !!position && review.external_id.localeCompare(position[1]) > 0)
  })
  const reviews = deduplicateReviews(candidates).slice(0, pageSize ?? undefined)
  const last = reviews.at(-1)
  return { reviews, next_cursor: last ? `google:${last.external_id}:${last.received_at}` : cursor }
}

const simulated = { origin: "synthetic", mode: "simulated" }

function errorResponse(error: unknown): Response {
  const failure = (code: string, status: number) => Response.json({ ...simulated, error_code: code, synchronized: false }, { status })
  if (error instanceof InvalidTokenError) return failure("invalid_token", 401)
  if (error instanceof TokenExpiredError) return failure("token_expired", 401)
  if (error instanceof InsufficientScopeError) return failure("insufficient_scope", 403)
  if (error instanceof RateLimitedError) return failure("rate_limited", 429)
  if (error instanceof ReviewFetchTimeoutError) return failure("timeout", 504)
  if (error instanceof ReviewContractError || error instanceof SyntaxError) return failure("invalid_request", 400)
  return failure("internal_error", 500)
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET" && request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "GET, POST" } })
    }
    try {
      let connection: ReviewConnection | undefined
      let options: FetchOptions = {}
      if (request.method === "POST") {
        const body = await request.json() as { connection?: ReviewConnection } & FetchOptions
        connection = body?.connection
        options = body
      } else {
        const url = new URL(request.url)
        if (url.searchParams.has("access_token")) throw new InvalidTokenError()
        const mode = url.searchParams.get("mode") ?? "simulated"
        if (mode !== "simulated") throw new ReviewContractError("invalid mode")
        connection = {
          commerce_id: url.searchParams.get("commerce_id") ?? "",
          external_account_id: url.searchParams.get("external_account_id") ?? "",
          connected_at: url.searchParams.get("connected_at") ?? "",
          mode,
        }
        options = {
          since_cursor: url.searchParams.get("since_cursor"),
          page_size: url.searchParams.has("page_size") ? Number(url.searchParams.get("page_size")) : null,
          scenario: url.searchParams.get("scenario"),
        }
      }
      if (!connection) throw new ReviewContractError("connection is required")
      return Response.json({ ...simulated, ...fetch_new_reviews(connection, options), synchronized: true })
    } catch (error) {
      return errorResponse(error)
    }
  },
}
