// 04-02 · FR-09 / FR-11 / D-011: creates the pending `responses` rows for eligible reviews.
// Reconciliation (04-04) then enqueues them, so the row always exists before the message.
import { isEligible } from '../_shared/automation/eligibility.ts'

export type Candidate = {
  review_id: string
  rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  review_text: string | null
  enabled: boolean
  selection_criteria_json: unknown
}

export type CollectStore = {
  candidates(limit: number): Promise<Candidate[]>
  create(reviewIds: string[]): Promise<number>
}

/** Returns how many responses were created; ineligible reviews are left untouched. */
export async function collect(store: CollectStore, limit = 200): Promise<number> {
  const ids = (await store.candidates(limit))
    .filter((c) => isEligible(
      { rating: c.rating, recommendation_type: c.recommendation_type, review_text: c.review_text },
      { enabled: c.enabled, selection_criteria_json: c.selection_criteria_json }))
    .map((c) => c.review_id)
  return ids.length ? await store.create(ids) : 0
}
