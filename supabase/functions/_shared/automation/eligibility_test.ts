// 03-09 · FR-11: boundary cases of isEligible; no I/O.
import assert from 'node:assert/strict'
import { type EligibilityReview, isEligible, parseCriteria } from './eligibility.ts'

const criteria = { ratings: [4, 5], recommendation_types: ['positive'], include_without_text: false }
const on = { enabled: true, selection_criteria_json: criteria }
const review = (r: Partial<EligibilityReview>): EligibilityReview => ({
  rating: null,
  recommendation_type: null,
  review_text: 'Muito bom.',
  ...r,
})

Deno.test('FR-11: rating at the edges of the accepted set', () => {
  assert.equal(isEligible(review({ rating: 3 }), on), false)
  assert.equal(isEligible(review({ rating: 4 }), on), true)
  assert.equal(isEligible(review({ rating: 5 }), on), true)
  assert.equal(isEligible(review({ rating: 1 }), on), false)
})

Deno.test('FR-11: recommendation accepted only when listed', () => {
  assert.equal(isEligible(review({ recommendation_type: 'positive' }), on), true)
  assert.equal(isEligible(review({ recommendation_type: 'negative' }), on), false)
})

Deno.test('FR-11: every signal of the review must be accepted', () => {
  assert.equal(isEligible(review({ rating: 5, recommendation_type: 'negative' }), on), false)
  assert.equal(isEligible(review({ rating: 2, recommendation_type: 'positive' }), on), false)
  assert.equal(isEligible(review({ rating: 5, recommendation_type: 'positive' }), on), true)
  assert.equal(isEligible(review({}), on), false)
})

Deno.test('FR-11: review without text follows include_without_text', () => {
  for (const review_text of [null, '', '   \n']) {
    assert.equal(isEligible(review({ rating: 5, review_text }), on), false)
    assert.equal(
      isEligible(review({ rating: 5, review_text }), {
        enabled: true,
        selection_criteria_json: { ...criteria, include_without_text: true },
      }),
      true,
    )
  }
})

Deno.test('FR-11: disabled automation is never eligible', () => {
  assert.equal(isEligible(review({ rating: 5 }), { ...on, enabled: false }), false)
})

Deno.test('FR-11: empty lists select nothing', () => {
  const none = { enabled: true, selection_criteria_json: { ...criteria, ratings: [], recommendation_types: [] } }
  assert.equal(isEligible(review({ rating: 5 }), none), false)
  assert.equal(isEligible(review({ recommendation_type: 'positive' }), none), false)
})

Deno.test('FR-11: malformed stored criteria fail closed', () => {
  for (
    const bad of [
      {}, // default of the column before the first save
      null,
      [],
      { ...criteria, ratings: [0] },
      { ...criteria, ratings: [6] },
      { ...criteria, ratings: ['5'] },
      { ...criteria, ratings: [4.5] },
      { ...criteria, recommendation_types: ['neutral'] },
      { ...criteria, include_without_text: 'false' },
      { ...criteria, min_rating: 1 },
    ]
  ) {
    assert.equal(parseCriteria(bad), null, JSON.stringify(bad))
    assert.equal(isEligible(review({ rating: 5 }), { enabled: true, selection_criteria_json: bad }), false)
  }
  assert.deepEqual(parseCriteria(criteria), criteria)
})
