import {
  decodeMetaCursor,
  deduplicateMetaReviews,
  encodeMetaCursor,
  MetaDuplicateConflictError,
  MetaExpiredTokenError,
  MetaInsufficientScopeError,
  MetaInvalidTokenError,
  MetaTimeoutError,
  normalizeMetaReview,
  readSyntheticMetaReviews,
} from './index.ts'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function assertEquals(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
  }
}

const authorization = {
  commerce_id: 'commerce-synthetic-001',
  page_id: 'page-synthetic-001',
  access_token: 'valid-synthetic-token',
  scopes: ['pages_read_user_content'],
}

Deno.test('normalizes a synthetic recommendation with stable and missing fields', () => {
  const review = normalizeMetaReview({
    external_id: 'meta-stable-1',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: null,
    rating: null,
    recommendation: 'positive',
    author_label: null,
    author_external_id: null,
    published_at: null,
    received_at: '2026-05-12T16:20:00Z',
  })

  assertEquals(review.external_id, 'meta-stable-1', 'stable external ID')
  assertEquals(review.channel, 'facebook', 'Facebook channel')
  assertEquals(review.origin, 'synthetic', 'synthetic origin')
  assertEquals(review.text, null, 'missing text stays explicit')
  assertEquals(review.author.label, null, 'missing author stays explicit')
  assertEquals(review.published_at, null, 'missing publication timestamp stays explicit')
})

Deno.test('deduplicates identical entries deterministically', () => {
  const raw = {
    external_id: 'meta-duplicate',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Texto sintetico',
    rating: null,
    recommendation: 'positive',
    author_label: 'Cliente',
    author_external_id: null,
    published_at: '2026-05-12T16:00:00Z',
    received_at: '2026-05-12T16:20:00Z',
  }
  const deduplicated = deduplicateMetaReviews([
    normalizeMetaReview(raw),
    normalizeMetaReview(raw),
  ])
  assertEquals(deduplicated.length, 1, 'duplicate count')
  assertEquals(deduplicated[0].external_id, 'meta-duplicate', 'stable duplicate ID')
})

Deno.test('rejects conflicting duplicate author data explicitly', () => {
  const base = {
    external_id: 'meta-conflict',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Texto sintetico',
    rating: null,
    recommendation: 'positive',
    author_label: 'Autor A',
    author_external_id: null,
    published_at: '2026-05-12T16:00:00Z',
    received_at: '2026-05-12T16:20:00Z',
  }
  try {
    deduplicateMetaReviews([
      normalizeMetaReview(base),
      normalizeMetaReview({ ...base, author_label: 'Autor B' }),
    ])
    throw new Error('expected duplicate conflict')
  } catch (error) {
    assert(error instanceof MetaDuplicateConflictError, 'typed duplicate conflict')
  }
})

Deno.test('reads a synthetic page and advances an opaque cursor', () => {
  const first = readSyntheticMetaReviews({
    authorization,
    page_size: 2,
  })
  assertEquals(first.origin, 'synthetic', 'synthetic origin')
  assertEquals(first.synchronized, true, 'synchronization state')
  assertEquals(first.reviews.length, 2, 'page size')

  const next = readSyntheticMetaReviews({
    authorization,
    page_size: 2,
    since_cursor: first.next_cursor,
  })
  assert(next.reviews.length > 0, 'second page has reviews')
  assert(next.reviews.every((review) => Date.parse(review.received_at) >
    decodeMetaCursor(first.next_cursor!)[0] || review.external_id >
    decodeMetaCursor(first.next_cursor!)[1]), 'cursor is advanced')

  assertEquals(next.reviews[0].external_id, 'meta-fb-no-text-003', 'deterministic cursor ordering')
})

Deno.test('invalid, expired, insufficient and timeout failures do not synchronize', () => {
  for (const [token, errorType] of [
    ['invalid', MetaInvalidTokenError],
    ['expired', MetaExpiredTokenError],
  ] as const) {
    let caught = false
    try {
      readSyntheticMetaReviews({
        authorization: { ...authorization, access_token: token },
      })
    } catch (error) {
      caught = error instanceof errorType
    }
    assert(caught, `${token} token is typed`)
  }

  let insufficient = false
  try {
    readSyntheticMetaReviews({
      authorization: { ...authorization, scopes: [] },
    })
  } catch (error) {
    insufficient = error instanceof MetaInsufficientScopeError
  }
  assert(insufficient, 'insufficient scope is typed')

  let timeout = false
  try {
    readSyntheticMetaReviews({
      authorization: { ...authorization, access_token: 'timeout' },
    })
  } catch (error) {
    timeout = error instanceof MetaTimeoutError
  }
  assert(timeout, 'timeout is typed')
})

Deno.test('Edge Function reports synthetic failures without exposing authorization', async () => {
  const { metaReviewsHandler } = await import('./index.ts')
  const response = await metaReviewsHandler(new Request(
    'https://example.test/meta-reviews',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        commerce_id: 'commerce-synthetic-001',
        page_id: 'page-synthetic-001',
        access_token: 'invalid',
        scopes: ['pages_read_user_content'],
      }),
    },
  ))
  assertEquals(response.status, 401, 'invalid token status')
  const body = await response.json() as Record<string, unknown>
  assertEquals(body.origin, 'synthetic', 'synthetic response origin')
  assertEquals(body.synchronized, false, 'failed synchronization state')
  const serialized = JSON.stringify(body)
  assert(!serialized.includes('sensitive-secret'), 'response does not expose credentials')
})
