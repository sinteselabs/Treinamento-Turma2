// 04-02 · FR-02 / FR-09 / D-008 / D-009 / T-007: ingests synthetic reviews from the 02-01 (Google)
// and 02-03 (Meta) adapters into public.reviews for connected simulated channel connections.
import {
  fetch_new_reviews as fetchGoogle, GOOGLE_SYNTHETIC_CATALOG, InsufficientScopeError,
  InvalidTokenError, RateLimitedError, ReviewFetchTimeoutError, TokenExpiredError,
} from '../google-reviews/index.ts'
import { fetch_new_reviews as fetchMeta, META_SYNTHETIC_CATALOG, MetaContractError } from '../meta-reviews/index.ts'

export type SimulatedConnection = {
  connection_id: string
  commerce_id: string
  channel: 'google' | 'facebook'
  external_account_id: string | null
  connected_at: string
}

export type StoredReviewInput = {
  external_review_id: string
  author_name: string | null
  author_external_id: string | null
  rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  review_text: string | null
  published_at: string | null
  received_at: string
}

export type IngestStore = {
  connections(limit: number): Promise<SimulatedConnection[]>
  save(connectionId: string, reviews: StoredReviewInput[], syncError?: string | null): Promise<number>
}

const SIMULATED_ACCOUNT = { google: 'account-synthetic-google', facebook: 'page-synthetic-001' } as const
const PAGE_SIZE = 100

/** Projects the deterministic synthetic catalog onto a commerce connection's post-activation timeline. */
export function projectSyntheticCatalog(
  rawCatalog: readonly Record<string, unknown>[],
  conn: Pick<SimulatedConnection, 'commerce_id' | 'channel' | 'connected_at'>,
  account: string,
): Record<string, unknown>[] {
  const connectedMs = Date.parse(conn.connected_at)
  const ranks = new Map<string, number>()
  let nextRank = 0
  return rawCatalog.map((raw) => {
    const extId = String(raw.external_id ?? '')
    let rank = ranks.get(extId)
    if (rank === undefined) {
      rank = extId === 'meta-fb-before-activation' ? -1 : ++nextRank
      ranks.set(extId, rank)
    }
    const publishedIso = new Date(connectedMs + rank * 1000).toISOString()
    const receivedIso = new Date(connectedMs + rank * 1000 + 500).toISOString()
    return {
      ...raw,
      commerce_id: conn.commerce_id,
      ...(conn.channel === 'facebook' ? { page_id: account } : {}),
      published_at: raw.published_at == null ? null : publishedIso,
      received_at: receivedIso,
    }
  })
}

export function classifySyncError(cause: unknown): string {
  if (cause instanceof TokenExpiredError) return 'token_expired'
  if (cause instanceof InvalidTokenError) return 'invalid_token'
  if (cause instanceof InsufficientScopeError) return 'insufficient_scope'
  if (cause instanceof RateLimitedError) return 'rate_limited'
  if (cause instanceof ReviewFetchTimeoutError) return 'timeout'
  if (cause instanceof MetaContractError) {
    return ['token_expired', 'invalid_token', 'insufficient_scope', 'rate_limited', 'timeout'].includes(cause.code)
      ? cause.code : 'unknown_error'
  }
  return 'unknown_error'
}

export function readSimulatedReviews(conn: SimulatedConnection): StoredReviewInput[] {
  const account = conn.external_account_id ?? SIMULATED_ACCOUNT[conn.channel]
  const out: StoredReviewInput[] = []
  let cursor: string | null = null
  if (conn.channel === 'google') {
    const catalog = projectSyntheticCatalog(GOOGLE_SYNTHETIC_CATALOG, conn, account)
    while (true) {
      const page = fetchGoogle(
        { commerce_id: conn.commerce_id, external_account_id: account, access_token: 'valid-synthetic-token', connected_at: conn.connected_at, mode: 'simulated' },
        { since_cursor: cursor, page_size: PAGE_SIZE }, null, null, catalog,
      )
      for (const r of page.reviews) {
        out.push({ external_review_id: r.external_review_id, author_name: r.author_label, author_external_id: r.author_external_id,
          rating: r.rating, recommendation_type: null, review_text: r.text, published_at: r.published_at, received_at: r.received_at })
      }
      if (page.reviews.length < PAGE_SIZE || !page.next_cursor || page.next_cursor === cursor) break
      cursor = page.next_cursor
    }
  } else {
    const catalog = projectSyntheticCatalog(META_SYNTHETIC_CATALOG, conn, account)
    while (true) {
      const page = fetchMeta({
        connection: { commerce_id: conn.commerce_id, external_account_id: account, connected_at: conn.connected_at,
          mode: 'simulated', access_token: 'valid-synthetic-token', scopes: ['pages_read_user_content'] },
        page_size: PAGE_SIZE, since_cursor: cursor,
      }, catalog)
      for (const r of page.reviews) {
        const rec = r.recommendation === 'positive' || r.recommendation === 'negative' ? r.recommendation : null
        out.push({ external_review_id: r.external_id, author_name: r.author_label, author_external_id: r.author_external_id,
          rating: null, recommendation_type: rec, review_text: r.text, published_at: r.published_at, received_at: r.received_at })
      }
      if (page.reviews.length < PAGE_SIZE || !page.next_cursor || page.next_cursor === cursor) break
      cursor = page.next_cursor
    }
  }
  return out
}

export async function ingest(store: IngestStore, limit = 50, reader = readSimulatedReviews): Promise<number> {
  let total = 0
  for (const conn of await store.connections(limit)) {
    try {
      total += await store.save(conn.connection_id, reader(conn), null)
    } catch (cause) {
      await store.save(conn.connection_id, [], classifySyncError(cause))
    }
  }
  return total
}
