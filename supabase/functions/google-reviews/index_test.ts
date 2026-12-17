import { deepStrictEqual as assertEquals, throws as assertThrows } from "node:assert/strict"
import googleReviews, {
  createHandler,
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
  mode: "simulated" as const, access_token: "valid-synthetic-token",
  connected_at: "2026-01-01T00:00:00Z",
  commerce_id: "commerce-synthetic-001",
  external_account_id: "account-synthetic-google",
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
  assertEquals(deduplicateReviews(reviews).length, 29)
  const supplied = reviews.filter((review) => Number(review.external_id.slice(-3)) >= 7)
  assertEquals(supplied.length, 23)
  assertEquals([1, 2, 3, 4, 5].map((rating) => supplied.filter((review) => review.rating === rating).length), [10, 3, 1, 2, 7])
  assertEquals(supplied.every((review) => !/Meatz|Kelvin|Kelven/.test(review.text ?? "")), true)
})

Deno.test("fetch excludes reviews at or before the connection cutoff", () => {
  const page = fetch_new_reviews({
    ...connection,
    connected_at: "2026-04-13T11:40:00Z",
  })
  assertEquals(page.reviews.slice(0, 2).map((review) => review.external_id), [
    "google-sim-005",
    "google-sim-006",
  ])
  assertEquals(page.reviews.length, 25)
})

Deno.test("cursor excludes reviews already synchronized", () => {
  const page = fetch_new_reviews(connection, "2026-03-12T18:15:00Z")
  assertEquals(page.reviews.slice(0, 3).map((review) => review.external_id), [
    "google-sim-004",
    "google-sim-005",
    "google-sim-006",
  ])
  assertEquals(page.reviews.length, 26)
})

Deno.test("pagination preserves a cursor and returns no duplicate external ID", () => {
  const first = fetch_new_reviews(connection, { page_size: 2 })
  assertEquals(first.reviews.map((review) => review.external_id), [
    "google-sim-001",
    "google-sim-002",
  ])
  assertEquals(first.next_cursor, "google:google-sim-002:2026-02-11T16:25:00Z")

  const second = fetch_new_reviews(connection, { since_cursor: first.next_cursor, page_size: 2 })
  assertEquals(second.reviews.map((review) => review.external_id), [
    "google-sim-003",
    "google-sim-004",
  ])
})

Deno.test("T-007 · valida conta e autorização sintética", () => {
  assertThrows(() => fetch_new_reviews({ ...connection, external_account_id: "other" }), InsufficientScopeError)
  assertThrows(() => fetch_new_reviews({ ...connection, access_token: "invalid" }), InvalidTokenError)
  assertEquals(fetch_new_reviews({ ...connection, access_token: "valid-synthetic-token" }).reviews.length, 29)
})

Deno.test("invalid token is a typed fetch failure", () => {
  assertThrows(() => fetch_new_reviews(connection, { scenario: "invalid_token" }), InvalidTokenError)
})

Deno.test("insufficient scope is a typed fetch failure", () => {
  assertThrows(() => fetch_new_reviews(connection, { scenario: "insufficient_scope" }), InsufficientScopeError)
})

Deno.test("timeout is a typed fetch failure", () => {
  assertThrows(() => fetch_new_reviews(connection, { scenario: "timeout" }), ReviewFetchTimeoutError)
})

const demoRequest = { mode: "simulated", access_token: "valid-synthetic-token" }

Deno.test("T-007 · falhas HTTP expõem apenas códigos e permitem retomar do mesmo cursor", async () => {
  const since_cursor = "2026-04-13T11:45:00Z"
  for (const [scenario, status] of Object.entries({
    invalid_token: 401, token_expired: 401, insufficient_scope: 403, timeout: 504, rate_limited: 429,
  })) {
    const result = await createHandler(true)(new Request("http://localhost/google-reviews", {
      method: "POST", body: JSON.stringify({ connection: demoRequest, scenario, since_cursor }),
    }))
    assertEquals(result.status, status)
    assertEquals(await result.json(), {
      origin: "synthetic", mode: "simulated", error_code: scenario, synchronized: false,
    })
  }
  assertEquals(fetch_new_reviews(connection, since_cursor).reviews.length, 25)
})

Deno.test("T-007 · paginação incremental preserva fuso, microssegundos e empates por ID", () => {
  let cursor: string | null = "2026-04-13T08:44:59.999999-03:00"
  for (const id of ["004", "005", "006"]) {
    const page = fetch_new_reviews(connection, cursor, 1)
    assertEquals(page.reviews.map(r => r.external_id), ["google-sim-" + id])
    cursor = page.next_cursor
  }
  assertEquals(fetch_new_reviews(connection, cursor, 1).reviews[0].external_id, "google-sim-007")
  const finalCursor = "google:google-sim-029:2026-07-23T12:05:00Z"
  assertEquals(fetch_new_reviews(connection, finalCursor), { reviews: [], next_cursor: finalCursor })
  const tie = fetch_new_reviews(connection, "google:google-sim-005:2026-06-15T12:10:00Z")
  assertEquals(tie.reviews[0].external_id, "google-sim-006")
  const raw = GOOGLE_SYNTHETIC_CATALOG[0]
  const newer = normalizeReview({ ...raw, received_at: "2026-01-10T14:35:00.000001Z" })
  assertEquals(deduplicateReviews([normalizeReview(raw), newer]), [newer])
})

Deno.test("T-007 · exige conexão simulada, marco válido e comércio do catálogo", () => {
  assertThrows(() => fetch_new_reviews({ ...connection, commerce_id: "other" }))
  assertThrows(() => fetch_new_reviews({ ...connection, connected_at: "" }))
  assertThrows(() => fetch_new_reviews({ ...connection, mode: "real" }))
  assertThrows(() => fetch_new_reviews(connection, "google:google-sim-005:2026-06-15T12"))
  assertThrows(() => fetch_new_reviews(connection, { page_size: 0 }))
})

const post = (data: unknown) => googleReviews.fetch(new Request("https://example.test", {
  method: "POST", body: JSON.stringify(data),
}))

Deno.test("T-007 · POST exige token, modo e paginação válida sem cenários externos", async () => {
  for (const access_token of [undefined, "invalid", "expired"]) {
    const response = await post({ connection: { ...demoRequest, access_token } })
    assertEquals(response.status, 401)
    assertEquals(await response.json(), {
      mode: "simulated", origin: "synthetic", synchronized: false,
      error_code: access_token === "expired" ? "token_expired" : "invalid_token",
    })
  }
  assertEquals((await post({ connection: { ...demoRequest, mode: undefined } })).status, 400)
  assertEquals((await post({ connection: demoRequest, scenario: "timeout" })).status, 400)
  assertEquals((await post({ connection: demoRequest, page_size: 101 })).status, 400)
  assertEquals((await googleReviews.fetch(new Request("https://example.test"))).status, 405)
  assertEquals((await googleReviews.fetch(new Request("https://example.test", { method: "POST", body: "{" }))).status, 400)
})

Deno.test("FR-02 · o POST rejeita alterações de comércio, conta ou marco na raiz e na conexão", async () => {
  for (const key of ["commerce_id", "external_account_id", "connected_at", "Connected_At", "credential_ref", "nested"]) {
    const extra = { [key]: "2000-01-01T00:00:00Z" }
    for (const body of [{ connection: demoRequest, ...extra }, { connection: { ...demoRequest, ...extra } }]) {
      const response = await post(body)
      assertEquals(response.status, 400)
      assertEquals(await response.json(), {
        mode: "simulated", origin: "synthetic", synchronized: false, error_code: "invalid_request",
      })
    }
  }
})

Deno.test("T-007 · POST exclui publicações anteriores e no marco e mantém o cursor final", async () => {
  const response = await post({ connection: demoRequest, page_size: 100 })
  assertEquals(response.status, 200)
  const page = await response.json()
  assertEquals(page.reviews.slice(0, 4).map((r: { external_id: string }) => r.external_id),
    ["google-sim-003", "google-sim-004", "google-sim-005", "google-sim-006"])
  assertEquals(page.reviews.length, 27)
  assertEquals(typeof page.next_cursor, "string")
  const end = await (await post({ connection: demoRequest, since_cursor: page.next_cursor })).json()
  assertEquals(end.reviews, [])
  assertEquals(end.next_cursor, page.next_cursor)
})
