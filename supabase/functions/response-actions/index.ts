// 03-08 · D-008 / D-009 / T-011 / T-012: authenticated simulated publishing.
import { get_reply as getGoogle, publish_reply as publishGoogle,
  ReplyConflictError, type GoogleReplyStore } from '../google-reviews/replies.ts'
import { get_reply as getMeta, publish_reply as publishMeta,
  type MetaReplyStore } from '../meta-reviews/replies.ts'
import { InsufficientScopeError, InvalidTokenError, RateLimitedError,
  ReviewContractError, ReviewFetchError, TokenExpiredError } from '../google-reviews/index.ts'
import { MetaContractError } from '../meta-reviews/index.ts'

const googleStore: GoogleReplyStore = new Map()
const metaStore: MetaReplyStore = new Map()
const SIMULATED_ACCOUNT = { google: 'account-synthetic-google', facebook: 'page-synthetic-001' } as const
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: cors })

async function rpc(url: string, key: string, token: string, name: string,
    args: Record<string, unknown>): Promise<{ data: Record<string, unknown> | null; error: { code: string } | null }> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const data = await response.json().catch(() => ({}))
  const fallback = response.status === 401 ? 'authentication_required' : 'unknown'
  return response.ok ? { data, error: null } : { data: null, error: { code: data.code ?? fallback } }
}

type Reservation = {
  response_id: string; version: number; body: string; channel: 'google' | 'facebook'
  status?: 'published' | 'uncertain_result'
  external_review_id: string; external_account_id: string | null; connected_at: string
  mode: 'simulated'; review_text: string | null; rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  published_at: string | null; received_at: string
}

// 04-02 / T-009: only failures known to happen before a send may be retried.
export function classifyPublishError(cause: unknown): 'failed' | 'uncertain' {
  if (cause instanceof ReplyConflictError) return 'uncertain'
  if (cause instanceof ReviewFetchError) {
    return cause instanceof TokenExpiredError || cause instanceof RateLimitedError ||
      cause instanceof InvalidTokenError || cause instanceof InsufficientScopeError
      ? 'failed' : 'uncertain'
  }
  if (cause instanceof ReviewContractError) return 'failed'
  if (cause instanceof MetaContractError) {
    return ['invalid_request', 'invalid_token', 'token_expired', 'insufficient_scope',
      'not_found', 'rate_limited'].includes(cause.code) ? 'failed' : 'uncertain'
  }
  return 'uncertain'
}

export async function responseActionsHandler(request: Request, services: {
  url?: string; anonKey?: string; serviceKey?: string; call?: typeof rpc
} = {}): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'POST') return reply({ error_code: 'method_not_allowed' }, 405)
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return reply({ error_code: 'authentication_required' }, 401)
  let body: Record<string, unknown>
  try { body = await request.json() } catch { return reply({ error_code: 'invalid_request' }, 400) }
  const action = body?.action ?? 'publish'
  if (!body || typeof body.commerce_id !== 'string' || typeof body.response_id !== 'string' ||
      !['publish', 'reconcile'].includes(action as string) ||
      (action === 'publish' &&
        (!Number.isSafeInteger(body.expected_version) || (body.expected_version as number) < 1))) {
    return reply({ error_code: 'invalid_request' }, 400)
  }
  const url = services.url ?? Deno.env.get('SUPABASE_URL')
  const anonKey = services.anonKey ?? Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = services.serviceKey ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const call = services.call ?? rpc
  if (!url || !anonKey || !serviceKey) return reply({ error_code: 'server_unavailable' }, 503)
  let reservation: Awaited<ReturnType<typeof rpc>>
  try { reservation = await call(url, anonKey, token,
      action === 'reconcile' ? 'reconcile_response_publish' : 'reserve_response_publish', {
    p_commerce_id: body.commerce_id,
    p_response_id: body.response_id,
    ...(action === 'publish' ? { p_expected_version: body.expected_version } : {}),
  }) } catch { return reply({ error_code: 'reservation_unavailable', recovery_action: 'reconcile' }, 503) }
  const { data, error } = reservation
  if (error) {
    const status = error.code === '28000' || error.code === 'authentication_required' || error.code.startsWith('PGRST30') ? 401 :
      error.code === '42501' ? 403 :
      ['40001', '55000', '23505'].includes(error.code) ? 409 :
      error.code === 'P0002' ? 404 : error.code === '0A000' ? 422 : 400
    return reply({ error_code: error.code }, status)
  }
  const reserved = data as Reservation | null
  if (!reserved) return reply({ error_code: 'reservation_unavailable' }, 503)
  if (action === 'reconcile' && reserved.status === 'published') {
    return reply({ response_id: reserved.response_id, version: reserved.version,
      status: 'published', mode: 'simulated', externally_published: false })
  }
  let outcome: 'confirmed' | 'uncertain' | 'failed' = 'uncertain'
  let externalId: string | null = null
  try {
    const account = reserved.external_account_id ?? SIMULATED_ACCOUNT[reserved.channel]
    const catalog = [{
      external_id: reserved.external_review_id,
      channel: reserved.channel, origin: 'synthetic',
      commerce_id: body.commerce_id, page_id: account,
      text: reserved.review_text, rating: reserved.rating,
      recommendation: reserved.recommendation_type,
      author_label: null, author_external_id: null,
      published_at: reserved.published_at, received_at: reserved.received_at,
    }]
    if (reserved.channel === 'google') {
      const connection = {
          commerce_id: body.commerce_id as string,
          external_account_id: account,
          access_token: 'valid-synthetic-token',
          connected_at: reserved.connected_at, mode: 'simulated' as const,
      }
      if (action === 'reconcile') {
        const found = getGoogle({ connection,
          review_external_id: reserved.external_review_id, catalog }, googleStore)
        if (found.text !== reserved.body) throw new ReplyConflictError('channel text differs')
      } else {
        publishGoogle({ connection, review_external_id: reserved.external_review_id,
          text: reserved.body, catalog }, googleStore)
      }
    } else {
      const connection = {
          commerce_id: body.commerce_id as string,
          external_account_id: account,
          access_token: 'valid-synthetic-token',
          scopes: ['pages_read_user_content', 'pages_manage_engagement'],
          connected_at: reserved.connected_at, mode: 'simulated' as const,
      }
      const confirmation = action === 'reconcile'
        ? getMeta({ connection, idempotency_key: reserved.response_id, catalog }, metaStore)
        : publishMeta({ connection, review_external_id: reserved.external_review_id,
          text: reserved.body, idempotency_key: reserved.response_id, catalog }, metaStore)
      if (confirmation.text !== reserved.body ||
          confirmation.review_external_id !== reserved.external_review_id) {
        throw new MetaContractError('duplicate_conflict')
      }
      externalId = confirmation.reply_id
    }
    outcome = 'confirmed'
  } catch (cause) { outcome = classifyPublishError(cause) }
  if (action === 'reconcile' && outcome !== 'confirmed') {
    return reply({ response_id: reserved.response_id, version: reserved.version,
      status: 'uncertain_result', mode: 'simulated', externally_published: false }, 202)
  }
  let result: Awaited<ReturnType<typeof rpc>>
  try { result = await call(url, serviceKey, serviceKey, 'finish_response_publish', {
    p_response_id: reserved.response_id,
    p_reserved_version: reserved.version,
    p_outcome: outcome,
    p_external_reply_id: externalId,
  }) } catch { return reply({ error_code: 'confirmation_unavailable', recovery_action: 'reconcile' }, 503) }
  if (result.error || !result.data) return reply({ error_code: 'confirmation_unavailable', recovery_action: 'reconcile' }, 503)
  return reply({
    response_id: reserved.response_id, version: result.data.version,
    status: result.data.status, mode: 'simulated', externally_published: false,
  }, outcome === 'confirmed' ? 200 : 202)
}

if (import.meta.main) Deno.serve((request) => responseActionsHandler(request))
