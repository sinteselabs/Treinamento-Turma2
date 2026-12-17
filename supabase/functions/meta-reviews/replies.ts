// 02-04 · D-008/D-009: simulated reply to a synthetic Facebook recommendation.
// Mirrors the probable Graph API route (POST /{open_graph_story_id}/comments with
// pages_manage_engagement), which Meta does not document for recommendations.
// No HTTP route on purpose (D-007): callers are tests and, later, the 04-02 worker.
import { fetch_new_reviews, type MetaReadOptions, MetaContractError } from './index.ts'

export type MetaReply = {
  reply_id: string
  review_external_id: string
  text: string
  idempotency_key: string
  mode: 'simulated'
  origin: 'synthetic'
  externally_published: false // D-008: never a real Facebook publication
  confirmed_at: string
}

/** Simulator state: the "Facebook" side. Persisted reply state lives in `responses` (04-02). */
export type MetaReplyStore = Map<string, MetaReply>

type Connection = MetaReadOptions['connection']
// confirmed: write + confirmation. timeout_after_write: written, caller sees a timeout.
// timeout_before_write: nothing written, caller sees a timeout. Others: failure before writing.
export type PublishOutcome =
  | 'confirmed' | 'timeout_after_write' | 'timeout_before_write'
  | 'token_expired' | 'rate_limited' | 'server_error'

function key(connection: Connection, idempotencyKey: string) {
  return `${connection.commerce_id}\0${connection.external_account_id}\0${idempotencyKey}`
}

function requireScope(connection: Connection, scope: string) {
  if (!connection.scopes.includes(scope)) throw new MetaContractError('insufficient_scope')
}

export function publish_reply(
  options: { connection: Connection; review_external_id: string; text: string; idempotency_key: string; outcome?: PublishOutcome; catalog?: readonly Record<string, unknown>[] },
  store: MetaReplyStore,
): MetaReply {
  const { connection, outcome = 'confirmed' } = options
  const text = options.text?.trim()
  const idempotencyKey = options.idempotency_key?.trim()
  if (!text || !idempotencyKey) throw new MetaContractError()

  // Reading validates mode, token and pages_read_user_content, and gives the reviews this
  // connection may answer (same commerce and Page, published after connected_at).
  // ponytail: one 100-item page; paginate with next_cursor if the catalog grows.
  const eligible = fetch_new_reviews({ connection, page_size: 100 }, options.catalog).reviews
  requireScope(connection, 'pages_manage_engagement')
  if (!eligible.some((review) => review.external_id === options.review_external_id)) {
    throw new MetaContractError('not_found')
  }

  const existing = store.get(key(connection, idempotencyKey))
  if (existing) {
    // Same key, same reply: return the stored one instead of publishing twice (T-009/T-010).
    if (existing.review_external_id !== options.review_external_id || existing.text !== text) {
      throw new MetaContractError('duplicate_conflict')
    }
    return existing
  }

  if (outcome === 'timeout_before_write') throw new MetaContractError('timeout')
  if (outcome !== 'confirmed' && outcome !== 'timeout_after_write') throw new MetaContractError(outcome)

  const reply: MetaReply = {
    reply_id: `meta-reply-${crypto.randomUUID()}`,
    review_external_id: options.review_external_id,
    text,
    idempotency_key: idempotencyKey,
    mode: 'simulated',
    origin: 'synthetic',
    externally_published: false,
    confirmed_at: new Date().toISOString(),
  }
  store.set(key(connection, idempotencyKey), reply)
  if (outcome === 'timeout_after_write') throw new MetaContractError('timeout')
  return reply
}

/** Reconciliation: finds a reply by idempotency key, as GET /{story}/comments would. */
export function get_reply(
  options: { connection: Connection; idempotency_key: string; catalog?: readonly Record<string, unknown>[] },
  store: MetaReplyStore,
): MetaReply {
  fetch_new_reviews({ connection: options.connection, page_size: 1 }, options.catalog) // validates token and read scope
  const reply = store.get(key(options.connection, options.idempotency_key?.trim() ?? ''))
  if (!reply) throw new MetaContractError('not_found')
  return reply
}
