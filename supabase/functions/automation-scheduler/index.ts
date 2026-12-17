// 04-04 · 04-02 · FR-09 / T-030: called every 5 minutes by the automation-scheduler Cron job.
// Creates responses for eligible reviews (03-09), then reconciliation enqueues what is due.
import { authorized, rpc, unauthorized } from '../automation-consumer/rpc.ts'
import { type Candidate, collect } from './collect.ts'

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
    if (!authorized(request)) return unauthorized()
    try {
      const created = await collect({
        candidates: (limit) => rpc<Candidate[]>('automation_candidate_reviews', { p_limit: limit }),
        create: (reviewIds) => rpc<number>('automation_create_responses', { p_review_ids: reviewIds }),
      })
      return Response.json({ created, enqueued: await rpc<number>('automation_reconcile', {}) })
    } catch {
      return Response.json({ error: 'automation_unavailable' }, { status: 503 })
    }
  },
}
