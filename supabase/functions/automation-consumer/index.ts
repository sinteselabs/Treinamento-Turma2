// 04-04 · FR-09 / FR-14 / FR-15: called every minute by the automation-consumer Cron job.
import { configFromEnv, generateReply, type ReplyResult } from '../_shared/ai/reply.ts'
import { type Channel, consume, type Deps, type Store } from './consume.ts'
import { authorized, rpc, unauthorized } from './rpc.ts'

const store: Store = {
  read: (quantity, visibilitySeconds) =>
    rpc('automation_read', { p_quantity: quantity, p_visibility_seconds: visibilitySeconds }),
  delete: (msgId) => rpc('automation_delete', { p_msg_id: msgId }),
  reserve: (id, queueToken) => rpc('automation_reserve', { p_response_id: id, p_queue_token: queueToken }),
  advance: (id, leaseToken, status, fields = {}) =>
    rpc('automation_advance', {
      p_response_id: id,
      p_lease_token: leaseToken,
      p_status: status,
      p_body: fields.body ?? null,
      p_ai_model: fields.ai_model ?? null,
      p_error_code: fields.error_code ?? null,
      p_external_reply_id: fields.external_reply_id ?? null,
    }),
}

// D-011: 04-02 plugs in the channel functions of 03-08. Until then nothing is sent and
// nothing is claimed as published (D-008/D-009).
const noChannel: Channel = {
  publish: () => Promise.resolve({ kind: 'not_sent', reason: 'channel_unavailable' }),
  lookup: () => Promise.resolve({ kind: 'inconclusive' }),
}

function generator(): Deps['generate'] {
  try {
    const config = configFromEnv()
    return (review, tone) => generateReply(review, tone, config)
  } catch {
    return () => Promise.resolve<ReplyResult>({ status: 'temporary_failure', reason: 'ai_unconfigured', attempts: [] })
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
    if (!authorized(request)) return unauthorized()
    try {
      return Response.json(await consume({ store, channel: noChannel, generate: generator() }))
    } catch {
      // Database or quota unavailable: say so, never claim the automation ran.
      return Response.json({ error: 'automation_unavailable' }, { status: 503 })
    }
  },
}
