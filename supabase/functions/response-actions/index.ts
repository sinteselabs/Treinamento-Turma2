// 03-08 · D-008 / D-009 / T-011 / T-012: authenticated simulated publishing.
import { publish_reply as publishGoogle, type GoogleReplyStore } from '../google-reviews/replies.ts'
import { publish_reply as publishMeta, type MetaReplyStore } from '../meta-reviews/replies.ts'
import { ReviewFetchTimeoutError } from '../google-reviews/index.ts'
import { MetaContractError } from '../meta-reviews/index.ts'

const googleStore: GoogleReplyStore = new Map()
const metaStore: MetaReplyStore = new Map()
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
  const data = await response.json()
  return response.ok ? { data, error: null } : { data: null, error: { code: data.code ?? 'unknown' } }
}

type Reservation = {
  response_id: string; version: number; body: string; channel: 'google' | 'facebook'
  external_review_id: string; external_account_id: string; connected_at: string
  mode: 'simulated'; review_text: string | null; rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  published_at: string | null; received_at: string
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
  if (!body || typeof body.commerce_id !== 'string' || typeof body.response_id !== 'string' ||
      !Number.isSafeInteger(body.expected_version) || (body.expected_version as number) < 1) {
    return reply({ error_code: 'invalid_request' }, 400)
  }
  const url = services.url ?? Deno.env.get('SUPABASE_URL')
  const anonKey = services.anonKey ?? Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = services.serviceKey ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const call = services.call ?? rpc
  if (!url || !anonKey || !serviceKey) return reply({ error_code: 'server_unavailable' }, 503)
  let reservation: Awaited<ReturnType<typeof rpc>>
  try { reservation = await call(url, anonKey, token, 'reserve_response_publish', {
    p_commerce_id: body.commerce_id,
    p_response_id: body.response_id,
    p_expected_version: body.expected_version,
  }) } catch { return reply({ error_code: 'reservation_unavailable' }, 503) }
  const { data, error } = reservation
  if (error) {
    const status = error.code === '42501' ? 403 : error.code === '40001' ? 409 :
      error.code === 'P0002' ? 404 : error.code === '0A000' ? 422 : 400
    return reply({ error_code: error.code }, status)
  }
  const reserved = data as Reservation | null
  if (!reserved) return reply({ error_code: 'reservation_unavailable' }, 503)
  let outcome: 'confirmed' | 'uncertain' | 'failed' = 'failed'
  let externalId: string | null = null
  try {
    const catalog = [{
      external_id: reserved.external_review_id,
      channel: reserved.channel, origin: 'synthetic',
      commerce_id: body.commerce_id, page_id: reserved.external_account_id,
      text: reserved.review_text, rating: reserved.rating,
      recommendation: reserved.recommendation_type,
      author_label: null, author_external_id: null,
      published_at: reserved.published_at, received_at: reserved.received_at,
    }]
    if (reserved.channel === 'google') {
      publishGoogle({
        connection: {
          commerce_id: body.commerce_id as string,
          external_account_id: reserved.external_account_id,
          access_token: 'valid-synthetic-token',
          connected_at: reserved.connected_at, mode: 'simulated',
        },
        review_external_id: reserved.external_review_id,
        text: reserved.body, catalog,
      }, googleStore)
    } else {
      const confirmation = publishMeta({
        connection: {
          commerce_id: body.commerce_id as string,
          external_account_id: reserved.external_account_id,
          access_token: 'valid-synthetic-token',
          scopes: ['pages_read_user_content', 'pages_manage_engagement'],
          connected_at: reserved.connected_at, mode: 'simulated',
        },
        review_external_id: reserved.external_review_id,
        text: reserved.body, idempotency_key: reserved.response_id, catalog,
      }, metaStore)
      externalId = confirmation.reply_id
    }
    outcome = 'confirmed'
  } catch (cause) {
    if (cause instanceof ReviewFetchTimeoutError ||
        (cause instanceof MetaContractError && cause.code === 'timeout')) outcome = 'uncertain'
  }
  let result: Awaited<ReturnType<typeof rpc>>
  try { result = await call(url, serviceKey, serviceKey, 'finish_response_publish', {
    p_response_id: reserved.response_id,
    p_reserved_version: reserved.version,
    p_outcome: outcome,
    p_external_reply_id: externalId,
  }) } catch { return reply({ error_code: 'confirmation_unavailable' }, 503) }
  if (result.error || !result.data) return reply({ error_code: 'confirmation_unavailable' }, 503)
  return reply({
    response_id: reserved.response_id, version: result.data.version,
    status: result.data.status, mode: 'simulated', externally_published: false,
  }, outcome === 'confirmed' ? 200 : 202)
}

if (import.meta.main) Deno.serve((request) => responseActionsHandler(request))
