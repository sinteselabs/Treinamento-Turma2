import {
  assertEquals,
  assertThrows,
} from "jsr:@std/assert@1.0.16"
import {
  GOOGLE_SYNTHETIC_CATALOG,
  InsufficientScopeError,
  InvalidTokenError,
  ReviewFetchTimeoutError,
  deduplicateReviews,
  fetch_new_reviews,
  normalizeReview,
  normalizeTimestamp,
} from "./index.ts"

const connection = {
  commerce_id: "commerce-synthetic-001",
  external_account_id: "google-synthetic-account",
}

Deno.test("normalizes a synthetic Google review with stable ID and origin", () => {
  const review = normalizeReview(GOOGLE_SYNTHETIC_CATALOG[0] as Record<string, unknown>)
  assertEquals(review.external_id, "google-sim-001")
  assertEquals(review.external_review_id, "google-sim-001")
  assertEquals(review.channel, "google")
  assertEquals(review.origin, "synthetic")
  assertEquals(review.rating, 5)
})

Deno.test("normalizes timestamps and requires a timezone", () => {
  assertEquals(normalizeTimestamp("2026-01-10T14:30:00Z"), "2026-01-10T14:30:00Z")
  assertEquals(normalizeTimestamp("2026-01-10T14:30:00.123456Z"), "2026-01-10T14:30:00.123456Z")
  assertThrows(() => normalizeTimestamp("2026-01-10T14:30:00", "received_at"))
})

Deno.test("deduplicates repeated external IDs once", () => {
  const reviews = GOOGLE_SYNTHETIC_CATALOG.map((raw) => normalizeReview(raw as Record<string, unknown>))
  assertEquals(deduplicateReviews(reviews).length, 6)
})

Deno.test("fetch excludes reviews at or before the connection cutoff", () => {
  const page = fetch_new_reviews({
    ...connection,
    cutoff_at: "2026-04-13T11:40:00Z",
  })
  assertEquals(page.reviews.map((review) => review.external_id), [
    "google-sim-005",
    "google-sim-006",
  ])
})

Deno.test("cursor excludes reviews already synchronized", () => {
  const page = fetch_new_reviews(connection, "2026-03-12T18:15:00Z")
  assertEquals(page.reviews.map((review) => review.external_id), [
    "google-sim-004",
    "google-sim-005",
    "google-sim-006",
  ])
})

Deno.test("pagination preserves a cursor and returns no duplicate external ID", () => {
  const first = fetch_new_reviews(connection, { page_size: 2 })
  assertEquals(first.reviews.map((review) => review.external_id), [
    "google-sim-001",
    "google-sim-002",
  ])
  assertEquals(first.next_cursor, "page:2")

  const second = fetch_new_reviews(connection, { since_cursor: first.next_cursor, page_size: 2 })
  assertEquals(second.reviews.map((review) => review.external_id), [
    "google-sim-003",
    "google-sim-004",
  ])
})

Deno.test("invalid token is a typed fetch failure", () => {
  assertThrows(
    () => fetch_new_reviews(connection, { scenario: "invalid_token" }),
    InvalidTokenError,
  )
})

Deno.test("insufficient scope is a typed fetch failure", () => {
  assertThrows(
    () => fetch_new_reviews(connection, { scenario: "insufficient_scope" }),
    InsufficientScopeError,
  )
})

Deno.test("timeout is a typed fetch failure", () => {
  assertThrows(
    () => fetch_new_reviews(connection, { scenario: "timeout" }),
    ReviewFetchTimeoutError,
  )
})

Deno.test("Edge Function exposes typed HTTP failures without credentials", async () => {
  const { default: googleReviews } = await import("./index.ts")
  const invalid = await googleReviews.fetch(
    new Request("http://localhost/google-reviews?commerce_id=commerce-synthetic-001&external_account_id=synthetic&scenario=invalid_token"),
  )
  assertEquals(invalid.status, 401)
  const body = await invalid.json()
  assertEquals(body.error, "invalid_token")
})
