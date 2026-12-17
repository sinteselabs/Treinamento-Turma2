// 04-04 · 04-02 · FR-02 / FR-09 / T-030: called every 5 minutes by the automation-scheduler Cron job.
// Ingests synthetic reviews (02-01/02-03), creates pending responses for eligible ones (03-09), then reconciles.
import { authorized, rpc, unauthorized } from '../automation-consumer/rpc.ts'
import { type Candidate, collect } from './collect.ts'
import { ingest, type SimulatedConnection } from './ingest.ts'

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
    if (!authorized(request)) return unauthorized()
    try {
      const ingested = await ingest({
        connections: (limit) => rpc<SimulatedConnection[]>('automation_simulated_connections', { p_limit: limit }),
        save: (connectionId, reviews, syncError) => rpc<number>('automation_store_reviews', {
          p_connection_id: connectionId, p_reviews: reviews, p_sync_error: syncError ?? null,
        }),
      })
      const created = await collect({
        candidates: (limit) => rpc<Candidate[]>('automation_candidate_reviews', { p_limit: limit }),
        create: (reviewIds) => rpc<number>('automation_create_responses', { p_review_ids: reviewIds }),
      })
      return Response.json({ ingested, created, enqueued: await rpc<number>('automation_reconcile', {}) })
    } catch {
      return Response.json({ error: 'automation_unavailable' }, { status: 503 })
    }
  },
}
