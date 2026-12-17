import { deepStrictEqual as assertEquals } from 'node:assert/strict'
import type { Target } from '../../automation-consumer/consume.ts'
import { type ChannelContext, simulatedChannel } from './simulated_channel.ts'

const ctx = (over: Partial<ChannelContext> = {}): ChannelContext => ({
  commerce_id: 'c1', response_id: 'r1', channel: 'google', external_account_id: null,
  connected_at: '2026-01-01T00:00:00Z', external_review_id: 'ext-1', review_text: 'Ótimo',
  rating: 5, recommendation_type: null, published_at: '2026-02-01T00:00:00Z',
  received_at: '2026-02-01T00:00:01Z', ...over,
})
const target = (over: Partial<Target> = {}): Target & { body: string } =>
  ({ channel: 'google', externalReviewId: 'ext-1', responseId: 'r1', leaseToken: 'l', body: 'Obrigado!', ...over })

Deno.test('D-008: no connected simulated connection means nothing is sent', async () => {
  const channel = simulatedChannel(() => Promise.resolve(null))
  assertEquals(await channel.publish(target()), { kind: 'not_sent', reason: 'channel_unavailable' })
  assertEquals(await channel.lookup(target()), { kind: 'inconclusive' })
})

Deno.test('T-010: Google publish is confirmed (simulated) and repeating the same text does not conflict', async () => {
  const channel = simulatedChannel(() => Promise.resolve(ctx({ commerce_id: 'google-ok' })))
  assertEquals(await channel.publish(target()), { kind: 'published' })
  assertEquals(await channel.publish(target()), { kind: 'published' })
  assertEquals(await channel.lookup(target()), { kind: 'found' })
})

Deno.test('T-009: Facebook publish returns the reply id; lookup finds the same reply by response id', async () => {
  const channel = simulatedChannel(() => Promise.resolve(ctx({
    commerce_id: 'meta-ok', channel: 'facebook', rating: null, recommendation_type: 'positive' })))
  const sent = await channel.publish(target({ channel: 'facebook' }))
  assertEquals(sent.kind, 'published')
  const found = await channel.lookup(target({ channel: 'facebook' }))
  assertEquals(found, { kind: 'found', externalReplyId: (sent as { externalReplyId: string }).externalReplyId })
})

Deno.test('T-009: a reply that is not found is inconclusive, never absent (volatile simulator)', async () => {
  const channel = simulatedChannel(() => Promise.resolve(ctx({ commerce_id: 'google-none' })))
  assertEquals(await channel.lookup(target()), { kind: 'inconclusive' })
})

Deno.test('review removed is a confirmed refusal; a bad connection is retried, not rejected', async () => {
  const gone = simulatedChannel(() => Promise.resolve(ctx({ commerce_id: 'google-gone', published_at: '2025-01-01T00:00:00Z' })))
  assertEquals(await gone.publish(target()), { kind: 'rejected', reason: 'review_removed' })
  // Review the connection cannot answer (published before it): adapter reports not found.
  // Unknown account: the adapter fails before any write.
  const broken = simulatedChannel(() => Promise.resolve(ctx({ commerce_id: 'google-bad', external_account_id: 'unknown' })))
  assertEquals((await broken.publish(target())).kind, 'not_sent')
})
