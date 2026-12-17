// 04-04 · FR-09 / T-030: called every 5 minutes by the automation-scheduler Cron job.
// Reconciliation only; 04-02 adds collection and eligibility (03-09) before it.
import { authorized, rpc, unauthorized } from '../automation-consumer/rpc.ts'

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
    if (!authorized(request)) return unauthorized()
    try {
      return Response.json({ enqueued: await rpc<number>('automation_reconcile', {}) })
    } catch {
      return Response.json({ error: 'automation_unavailable' }, { status: 503 })
    }
  },
}
