import { deepStrictEqual as assertEquals, ok as assert } from 'node:assert/strict'
import { RateLimitedError } from '../google-reviews/index.ts'
import { responseActionsHandler } from '../response-actions/index.ts'
import { simulatedChannel } from '../_shared/automation/simulated_channel.ts'
import { ingest, readSimulatedReviews, type SimulatedConnection, type StoredReviewInput } from './ingest.ts'

const conn = (over: Partial<SimulatedConnection> = {}): SimulatedConnection => ({
  connection_id: 'conn-g',
  commerce_id: 'commerce-uuid-1',
  channel: 'google',
  external_account_id: null,
  connected_at: '2026-12-17T05:00:00.999456+00:00',
  ...over,
})

Deno.test('04-02 · D-008 / T-007: reads Google and Facebook synthetic catalogs after connected_at and allows publishing', async () => {
  const google = readSimulatedReviews(conn())
  assertEquals(google.length, 29) // 30 catalog entries minus duplicate google-sim-006
  assert(google.every((r) => (r.published_at ?? r.received_at) > '2026-12-17T05:00:00.999456Z'))

  const fb = readSimulatedReviews(conn({ connection_id: 'conn-f', channel: 'facebook' }))
  assertEquals(fb.length, 5) // 7 catalog entries minus duplicate 004 and before-activation
  assert(fb.every((r) => !r.external_review_id.includes('before-activation')))

  // Ingested review timestamps and null external_account_id work with simulatedChannel (AI) and response-actions (manual).
  const first = google[0]
  const aiChannel = simulatedChannel(() => Promise.resolve({
    commerce_id: 'commerce-uuid-1', response_id: 'resp-ai', channel: 'google', external_account_id: null,
    connected_at: '2026-12-17T05:00:00.999456+00:00', external_review_id: first.external_review_id,
    review_text: first.review_text, rating: first.rating, recommendation_type: null,
    published_at: first.published_at, received_at: first.received_at,
  }))
  assertEquals(await aiChannel.publish({
    channel: 'google', externalReviewId: first.external_review_id, responseId: 'resp-ai', leaseToken: 'l1', body: 'Obrigado!',
  }), { kind: 'published' })

  const manualRes = await responseActionsHandler(new Request('https://example.test/functions/v1/response-actions', {
    method: 'POST',
    headers: { Authorization: 'Bearer user-jwt', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'publish', commerce_id: 'commerce-uuid-1', response_id: 'resp-manual', expected_version: 1 }),
  }), {
    url: 'https://example.test', anonKey: 'anon', serviceKey: 'srv',
    call: (_u, _k, _t, name) => Promise.resolve(name === 'reserve_response_publish'
      ? { data: { response_id: 'resp-manual', version: 2, body: 'Agradecemos a visita!', channel: 'google',
          external_review_id: first.external_review_id, external_account_id: null,
          connected_at: '2026-12-17T05:00:00.999456+00:00', mode: 'simulated', review_text: first.review_text,
          rating: first.rating, recommendation_type: null, published_at: first.published_at, received_at: first.received_at }, error: null }
      : { data: { version: 2, status: 'published' }, error: null }),
  })
  assertEquals(manualRes.status, 200)
  assertEquals((await manualRes.json()).status, 'published')
})

Deno.test('04-02: ingest stores reviews per connection and records safe error codes without aborting', async () => {
  const saved: Array<[string, number, string | null | undefined]> = []
  const total = await ingest({
    connections: () => Promise.resolve([conn({ connection_id: 'ok' }), conn({ connection_id: 'err' })]),
    save: (id, reviews, err) => { saved.push([id, reviews.length, err]); return Promise.resolve(reviews.length) },
  }, 10, (c) => {
    if (c.connection_id === 'err') throw new RateLimitedError()
    return [{ external_review_id: 'g1', author_name: null, author_external_id: null, rating: 5,
      recommendation_type: null, review_text: 'Oi', published_at: null, received_at: '2026-12-17T06:00:00Z' } satisfies StoredReviewInput]
  })
  assertEquals(total, 1)
  assertEquals(saved, [['ok', 1, null], ['err', 0, 'rate_limited']])
})
