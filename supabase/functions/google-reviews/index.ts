export type Channel = "google" | "facebook"
export type Origin = "synthetic" | "live"
export type Recommendation = "positive" | "negative"

export interface ReviewConnection {
  commerce_id: string
  external_account_id: string
  cutoff_at?: string | null
  connection_cutoff?: string | null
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
export class ReviewConflictError extends ReviewContractError {}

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
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(text)) {
    throw new ReviewContractError(`${name} must include a timezone`)
  }
  const parsed = new Date(text.replace(/Z$/i, "+00:00"))
  if (Number.isNaN(parsed.getTime())) {
    throw new ReviewContractError(`${name} must be a valid ISO-8601 timestamp`)
  }
  const fractionMatch = text.match(/\.(\d{1,9})(?:Z|[+-]\d{2}:\d{2})$/i)
  const fraction = fractionMatch ? fractionMatch[1].slice(0, 6).padEnd(6, "0") : null
  const iso = parsed.toISOString()
  if (fraction !== null && fraction !== "000000") {
    return iso.replace(/\.\d{3}Z$/, `.${fraction}Z`)
  }
  return iso.replace(".000Z", "Z")
}

export function normalizeReview(raw: Record<string, unknown>): NormalizedReview {
  const rawExternalId = raw.external_id ?? raw.external_review_id
  const externalId = requiredString(rawExternalId, "external_id")
  const channel = typeof raw.channel === "string" ? raw.channel.trim().toLowerCase() : raw.channel
  if (channel !== "google" && channel !== "facebook") {
    throw new ReviewContractError("channel must be google or facebook")
  }
  if (raw.origin !== "synthetic" && raw.origin !== "live") {
    throw new ReviewContractError("origin must be synthetic or live")
  }
  let text: string | null = null
  if (raw.text !== null && raw.text !== undefined) {
    if (typeof raw.text !== "string") throw new ReviewContractError("text must be a string or null")
    text = raw.text.trim() || null
  }
  let rating: number | null = null
  if (raw.rating !== null && raw.rating !== undefined) {
    if (typeof raw.rating !== "boolean" && typeof raw.rating === "number" && Number.isInteger(raw.rating) && raw.rating >= 1 && raw.rating <= 5) {
      rating = raw.rating
    } else {
      throw new ReviewContractError("rating must be an integer from 1 to 5")
    }
  }
  let recommendation: Recommendation | null = null
  if (raw.recommendation !== null && raw.recommendation !== undefined) {
    const value = typeof raw.recommendation === "string" ? raw.recommendation.trim().toLowerCase() : raw.recommendation
    if (value !== "positive" && value !== "negative") {
      throw new ReviewContractError("recommendation must be positive or negative")
    }
    recommendation = value
  }
  if (channel === "google" && recommendation !== null) throw new ReviewContractError("google reviews do not use recommendation")
  if (channel === "facebook" && rating !== null) throw new ReviewContractError("facebook reviews do not use rating")
  const receivedAt = normalizeTimestamp(raw.received_at, "received_at")
  if (receivedAt === null) throw new ReviewContractError("received_at is required")
  return {
    external_id: externalId,
    external_review_id: externalId,
    channel,
    origin: raw.origin,
    text,
    rating,
    recommendation,
    author_label: optionalString(raw.author_label, "author_label"),
    author_external_id: optionalString(raw.author_external_id, "author_external_id"),
    commerce_id: optionalString(raw.commerce_id, "commerce_id"),
    published_at: normalizeTimestamp(raw.published_at, "published_at"),
    received_at: receivedAt,
  }
}

function reviewVersion(review: NormalizedReview): [number, number, string, number, string] {
  const published = review.published_at ? Date.parse(review.published_at) : -Infinity
  return [Date.parse(review.received_at), published, review.text ?? "", review.rating ?? -1, review.recommendation ?? ""]
}

export function deduplicateReviews(reviews: Iterable<NormalizedReview>): NormalizedReview[] {
  const unique = new Map<string, NormalizedReview>()
  for (const review of reviews) {
    const key = [review.channel, review.external_id, review.origin, review.commerce_id ?? ""].join("\u0000")
    const current = unique.get(key)
    if (!current) {
      unique.set(key, review)
      continue
    }
    const a = reviewVersion(review)
    const b = reviewVersion(current)
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        if (typeof a[i] === "number" && typeof b[i] === "number" && (a[i] as number) > (b[i] as number)) unique.set(key, review)
        else if (typeof a[i] === "string" && typeof b[i] === "string" && (a[i] as string) > (b[i] as string)) unique.set(key, review)
        break
      }
    }
  }
  return [...unique.values()].sort((a, b) => a.external_id.localeCompare(b.external_id))
}

export function fetch_new_reviews(
  connection: ReviewConnection,
  sinceCursorOrOptions: string | FetchOptions | null = null,
  pageSizeArg: number | null = null,
  scenarioArg: string | null = null,
): ReviewPage {
  if (!connection || typeof connection !== "object") throw new ReviewContractError("connection is required")
  requiredString(connection.commerce_id, "commerce_id")
  requiredString(connection.external_account_id, "external_account_id")

  const options: FetchOptions = typeof sinceCursorOrOptions === "string" || sinceCursorOrOptions === null
    ? { since_cursor: sinceCursorOrOptions, page_size: pageSizeArg, scenario: scenarioArg }
    : sinceCursorOrOptions
  const scenario = typeof options.scenario === "string" ? options.scenario.trim().toLowerCase() : undefined
  if (scenario === "invalid_token") throw new InvalidTokenError("simulated Google token is invalid")
  if (scenario === "insufficient_scope") throw new InsufficientScopeError("simulated Google scope is insufficient")
  if (scenario === "timeout") throw new ReviewFetchTimeoutError("simulated Google fetch timed out")
  if (scenario !== undefined && scenario !== null && !["success"].includes(scenario)) {
    throw new ReviewContractError("scenario is unknown")
  }

  let sinceCursor = options.since_cursor ?? null
  let cursorTime: number | null = null
  let start = 0
  if (sinceCursor && sinceCursor.startsWith("page:")) {
    const rest = sinceCursor.slice(5)
    const [startText, baseCursor] = rest.split(":", 2)
    if (!startText || !/^\d+$/.test(startText)) throw new ReviewContractError("since_cursor is invalid")
    start = Number(startText)
    sinceCursor = baseCursor || null
  }
  if (sinceCursor !== null) {
    const normalized = normalizeTimestamp(sinceCursor, "since_cursor")
    if (normalized === null) throw new ReviewContractError("since_cursor is required")
    cursorTime = Date.parse(normalized)
  }

  const cutoffText = connection.cutoff_at ?? connection.connection_cutoff ?? null
  const cutoffTime = cutoffText === null ? null : Date.parse(normalizeTimestamp(cutoffText, "cutoff_at")!)
  if (cutoffText !== null && Number.isNaN(cutoffTime)) throw new ReviewContractError("cutoff_at must be a valid ISO-8601 timestamp")

  const pageSize = options.page_size ?? null
  if (pageSize !== null) {
    if (typeof pageSize !== "number" || !Number.isInteger(pageSize) || pageSize < 1) {
      throw new ReviewContractError("page_size must be a positive integer")
    }
  }

  const normalizedReviews: NormalizedReview[] = []
  for (const raw of GOOGLE_SYNTHETIC_CATALOG) {
    const review = normalizeReview(raw)
    if (review.origin !== "synthetic") throw new ReviewContractError("synthetic catalog cannot contain live origin")
    if (review.commerce_id !== connection.commerce_id) throw new ReviewContractError("review commerce_id does not match the connection")
    const receivedTime = Date.parse(review.received_at)
    if (cursorTime !== null && receivedTime <= cursorTime) continue
    if (cutoffTime !== null && receivedTime <= cutoffTime) continue
    normalizedReviews.push(review)
  }

  const deduplicated = deduplicateReviews(normalizedReviews)
  if (pageSize === null) {
    const latest = deduplicated.length ? deduplicated.reduce((a, b) => Date.parse(a.received_at) >= Date.parse(b.received_at) ? a : b) : null
    return { reviews: deduplicated, next_cursor: latest ? latest.received_at : sinceCursor }
  }

  const selected = deduplicated.slice(start, start + pageSize)
  let nextCursor: string | null = null
  if (start + pageSize < deduplicated.length) {
    nextCursor = `page:${start + pageSize}${sinceCursor ? `:${sinceCursor}` : ""}`
  } else if (deduplicated.length) {
    const latest = deduplicated.reduce((a, b) => Date.parse(a.received_at) >= Date.parse(b.received_at) ? a : b)
    nextCursor = latest.received_at
  } else {
    nextCursor = sinceCursor
  }
  return { reviews: selected, next_cursor: nextCursor }
}

function errorResponse(error: unknown): Response {
  if (error instanceof InvalidTokenError) return Response.json({ error: "invalid_token", name: error.name }, { status: 401 })
  if (error instanceof InsufficientScopeError) return Response.json({ error: "insufficient_scope", name: error.name }, { status: 403 })
  if (error instanceof ReviewFetchTimeoutError) return Response.json({ error: "review_fetch_timeout", name: error.name }, { status: 504 })
  if (error instanceof ReviewContractError) return Response.json({ error: "review_contract_error", message: error.message }, { status: 400 })
  return Response.json({ error: "internal_error" }, { status: 500 })
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET" && request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "GET, POST" } })
    }
    try {
      let connection: ReviewConnection
      let options: FetchOptions = {}
      if (request.method === "POST") {
        const body = await request.json() as { connection?: ReviewConnection } & FetchOptions
        connection = body.connection!
        options = body
      } else {
        const url = new URL(request.url)
        connection = {
          commerce_id: url.searchParams.get("commerce_id") ?? "",
          external_account_id: url.searchParams.get("external_account_id") ?? "",
          cutoff_at: url.searchParams.get("cutoff_at"),
        }
        options = {
          since_cursor: url.searchParams.get("since_cursor"),
          page_size: url.searchParams.has("page_size") ? Number(url.searchParams.get("page_size")) : null,
          scenario: url.searchParams.get("scenario"),
        }
      }
      if (!connection) throw new ReviewContractError("connection is required")
      return Response.json(fetch_new_reviews(connection, options))
    } catch (error) {
      return errorResponse(error)
    }
  },
}
