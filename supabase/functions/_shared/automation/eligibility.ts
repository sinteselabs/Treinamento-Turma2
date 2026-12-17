// 03-09 · FR-11 / D-011: decides whether a review enters the automatic reply.
// Pure, no I/O, reused by the 04-02 automation. Concrete criteria are still open
// with Erick, so they come from automation_configs, never from fixed rules here.
// Format of selection_criteria_json: docs/specs/03-09-elegibilidade.md.

/** Fields of a `reviews` row that the decision reads. */
export type EligibilityReview = {
  rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  review_text: string | null
}

/** Fields of an `automation_configs` row that the decision reads. */
export type EligibilityConfig = {
  enabled: boolean
  selection_criteria_json: unknown
}

export type SelectionCriteria = {
  ratings: number[]
  recommendation_types: ('positive' | 'negative')[]
  include_without_text: boolean
}

const KEYS = ['ratings', 'recommendation_types', 'include_without_text']

/** Same rules as public.save_automation_config; null when the stored value is malformed. */
export function parseCriteria(value: unknown): SelectionCriteria | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const c = value as Record<string, unknown>
  if (Object.keys(c).some((k) => !KEYS.includes(k))) return null
  const { ratings, recommendation_types, include_without_text } = c
  if (!Array.isArray(ratings) || !ratings.every((r) => [1, 2, 3, 4, 5].includes(r))) return null
  if (
    !Array.isArray(recommendation_types) ||
    !recommendation_types.every((t) => t === 'positive' || t === 'negative')
  ) return null
  if (typeof include_without_text !== 'boolean') return null
  return { ratings, recommendation_types, include_without_text }
}

/**
 * Fails closed: disabled automation, malformed criteria or a review with neither
 * rating nor recommendation is never eligible. Every signal the review carries
 * (rating and/or recommendation) must be accepted.
 */
export function isEligible(review: EligibilityReview, config: EligibilityConfig): boolean {
  if (config.enabled !== true) return false
  const criteria = parseCriteria(config.selection_criteria_json)
  if (!criteria) return false
  const { rating, recommendation_type: recommendation } = review
  if (rating === null && recommendation === null) return false
  if (rating !== null && !criteria.ratings.includes(rating)) return false
  if (recommendation !== null && !criteria.recommendation_types.includes(recommendation)) return false
  return criteria.include_without_text || (review.review_text ?? '').trim() !== ''
}
