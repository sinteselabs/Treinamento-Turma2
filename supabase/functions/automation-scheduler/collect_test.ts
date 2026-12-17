import { deepStrictEqual as assertEquals } from 'node:assert/strict'
import { type Candidate, collect } from './collect.ts'

const criteria = { ratings: [4, 5], recommendation_types: ['positive'], include_without_text: false }
const cand = (review_id: string, over: Partial<Candidate> = {}): Candidate => ({
  review_id, rating: 5, recommendation_type: null, review_text: 'Ótimo', enabled: true,
  selection_criteria_json: criteria, ...over,
})

Deno.test('FR-11 / D-011: only eligible reviews get a pending response', async () => {
  const created: string[][] = []
  const store = {
    candidates: () => Promise.resolve([
      cand('ok'), cand('low', { rating: 2 }), cand('off', { enabled: false }),
      cand('empty', { review_text: ' ' }), cand('bad', { selection_criteria_json: {} }),
    ]),
    create: (ids: string[]) => { created.push(ids); return Promise.resolve(ids.length) },
  }
  assertEquals(await collect(store), 1)
  assertEquals(created, [['ok']])
})

Deno.test('nothing eligible creates nothing', async () => {
  let called = false
  const store = {
    candidates: () => Promise.resolve([cand('low', { rating: 1 })]),
    create: () => { called = true; return Promise.resolve(0) },
  }
  assertEquals(await collect(store), 0)
  assertEquals(called, false)
})
