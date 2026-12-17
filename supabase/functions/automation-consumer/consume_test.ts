import { deepStrictEqual as assertEquals } from 'node:assert/strict'
import type { ReplyResult } from '../_shared/ai/reply.ts'
import { type Channel, consume, type Deps, type Message, processResponse, type PublishResult, type Store } from './consume.ts'
import { authorized } from './rpc.ts'

type Row = { status: string; body: string | null; attempts: number; token: string | null; queue: string | null; error?: string; reply?: string }

// In-memory stand-in for the SQL reservation (automation_reserve/advance); the real rules are
// covered by supabase/tests/automation_queue.sql.
function fakeStore(rows: Record<string, Row>, queue: Message[] = []) {
  const deleted: number[] = []
  const store: Store = {
    read: (quantity) => Promise.resolve(queue.splice(0, quantity)),
    delete: (msgId) => Promise.resolve(deleted.push(msgId)),
    async reserve(id, queueToken) {
      await Promise.resolve()
      const row = rows[id]
      const lookup = row.status === 'publishing' || row.status === 'uncertain_result'
      if (row.queue !== queueToken || ['published', 'blocked', 'rejected'].includes(row.status) || (!lookup && row.attempts >= 6)) return null
      row.queue = null
      row.status = lookup ? 'uncertain_result' : row.status === 'ready' ? 'publishing' : 'generating'
      row.attempts += lookup ? 0 : 1
      row.token = crypto.randomUUID()
      return {
        lease_token: row.token, status: row.status as 'generating', body: row.body, channel: 'google', tone: 'cordial',
        review: { external_review_id: 'ext-1', text: 'Ótimo', rating: 5, recommendation_type: null, author_name: null, author_external_id: null },
      }
    },
    async advance(id, token, status, fields = {}) {
      await Promise.resolve()
      const row = rows[id]
      if (row.token !== token) return false
      Object.assign(row, {
        status, token: null, queue: status === 'ready' ? token : null,
        error: fields.error_code, body: fields.body ?? row.body, reply: fields.external_reply_id,
      })
      return true
    },
  }
  return { store, deleted }
}

function fakeChannel(results: (PublishResult | Error)[], lookups: ('found' | 'absent' | 'inconclusive' | Error)[] = []) {
  const calls: string[] = []
  const channel: Channel = {
    async publish() {
      calls.push('publish')
      await Promise.resolve()
      const next = results.shift() ?? { kind: 'published', externalReplyId: 'reply-1' }
      if (next instanceof Error) throw next
      return next
    },
    async lookup() {
      calls.push('lookup')
      const next = lookups.shift() ?? 'inconclusive'
      if (next instanceof Error) throw next
      return next === 'found' ? { kind: 'found', externalReplyId: 'reply-1' } : { kind: next }
    },
  }
  return { channel, calls }
}

const ready = (): Promise<ReplyResult> => Promise.resolve({ status: 'ready', text: 'Obrigado!', model: 'm', attempts: [] })
const pending = (): Row => ({ status: 'pending', body: null, attempts: 0, token: null, queue: 'q1' })

Deno.test('T-010: duplicate delivery and concurrent consumers publish once', async () => {
  const rows = { r1: pending() }
  const { store } = fakeStore(rows)
  const { channel, calls } = fakeChannel([])
  const deps: Deps = { store, channel, generate: ready }
  const results = await Promise.all([processResponse('r1', 'q1', deps), processResponse('r1', 'q1', deps)])
  assertEquals(results.sort(), ['published', 'skipped'])
  assertEquals(await processResponse('r1', 'q1', deps), 'skipped')
  assertEquals(calls, ['publish'])
  assertEquals(rows.r1, { status: 'published', body: 'Obrigado!', attempts: 2, token: null, queue: null, error: undefined, reply: 'reply-1' })
})

Deno.test('#90 review: a stale message cannot skip the retry wait or resume a paused row', async () => {
  const rows = { r1: { ...pending(), status: 'temporary_failure', attempts: 1, queue: null } }
  const { channel, calls } = fakeChannel([])
  assertEquals(await processResponse('r1', 'q1', { store: fakeStore(rows).store, channel, generate: ready }), 'skipped')
  assertEquals([rows.r1.status, rows.r1.attempts, calls], ['temporary_failure', 1, []])
})

Deno.test('T-009: timeout, 5xx and unproven failures become uncertain_result; proven ones do not', async () => {
  const cases: [PublishResult | Error, string, string][] = [
    [new DOMException('timeout', 'TimeoutError'), 'uncertain_result', 'channel_error'],
    [{ kind: 'uncertain', reason: 'http_503' }, 'uncertain_result', 'http_503'],
    [{ kind: 'not_sent', reason: 'rate_limited' }, 'temporary_failure', 'rate_limited'],
    [{ kind: 'rejected', reason: 'review_removed' }, 'rejected', 'review_removed'],
  ]
  for (const [result, status, error] of cases) {
    const rows = { r1: pending() }
    const { channel } = fakeChannel([result])
    assertEquals(await processResponse('r1', 'q1', { store: fakeStore(rows).store, channel, generate: ready }), status)
    assertEquals([rows.r1.status, rows.r1.error], [status, error])
  }
})

Deno.test('T-009: uncertain result is looked up before any resend', async () => {
  for (const [lookup, status, calls] of [
    ['found', 'published', ['lookup']],
    ['inconclusive', 'uncertain_result', ['lookup']],
    [new Error('down'), 'uncertain_result', ['lookup']],
    ['absent', 'published', ['lookup', 'publish']],
  ] as const) {
    // Consumer lost after the send: reservation expired while publishing.
    const rows = { r1: { status: 'publishing', body: 'Olá', attempts: 2, token: null, queue: 'q1' } }
    const { channel, calls: made } = fakeChannel([], [lookup])
    assertEquals(await processResponse('r1', 'q1', { store: fakeStore(rows).store, channel, generate: ready }), status)
    assertEquals(made, calls)
  }
})

Deno.test('AI failures are recorded without publishing; exhausted rows are not reserved', async () => {
  const rows = { r1: pending(), r2: { ...pending(), status: 'temporary_failure', attempts: 6 } }
  const { channel, calls } = fakeChannel([])
  const generate = () => Promise.resolve<ReplyResult>({ status: 'blocked', reason: 'promise', attempts: [{ model: 'm', reason: 'promise' }] })
  const deps = { store: fakeStore(rows).store, channel, generate }
  assertEquals(await processResponse('r1', 'q1', deps), 'blocked')
  assertEquals(await processResponse('r2', 'q1', deps), 'skipped')
  assertEquals([rows.r1.error, calls], ['promise', []])
})

Deno.test('messages are deleted after the state is written and kept on errors until the 5th read', async () => {
  const rows = { r1: pending() }
  const queue: Message[] = [
    { msg_id: 1, read_count: 1, response_id: 'r1', queue_token: 'q1' },
    { msg_id: 2, read_count: 1, response_id: null, queue_token: null },
    { msg_id: 3, read_count: 1, response_id: 'missing', queue_token: 'q1' },
    { msg_id: 4, read_count: 5, response_id: 'missing', queue_token: 'q1' },
  ]
  const { store, deleted } = fakeStore(rows, queue)
  const counts = await consume({ store, channel: fakeChannel([]).channel, generate: ready }, 10)
  assertEquals(counts, { published: 1, invalid_message: 1, error: 2 })
  assertEquals(deleted, [1, 2, 4])
})

Deno.test('only the Cron secret is accepted', () => {
  const request = (auth?: string) => new Request('http://x', { method: 'POST', headers: auth ? { Authorization: auth } : {} })
  assertEquals(authorized(request('Bearer s3cret'), 's3cret'), true)
  assertEquals(authorized(request('Bearer s3cre'), 's3cret'), false)
  assertEquals(authorized(request(), 's3cret'), false)
  assertEquals(authorized(request('Bearer '), ''), false)
})
