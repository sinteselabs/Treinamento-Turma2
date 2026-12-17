// 04-04 · FR-09 / FR-14 / FR-15 / T-009 / T-010: one consumer pass over the automation queue.
// The state machine lives in responses (see the automation_queue migration); this module only
// decides what each reserved step records. No review or reply text is ever logged (D-004).
import type { ReplyResult, Review } from '../_shared/ai/reply.ts'

export type Reserved = {
  lease_token: string
  status: 'generating' | 'publishing' | 'uncertain_result'
  body: string | null
  channel: 'google' | 'facebook'
  tone: string
  review: {
    external_review_id: string
    text: string | null
    rating: number | null
    recommendation_type: 'positive' | 'negative' | null
    author_name: string | null
    author_external_id: string | null
  }
}

export type Outcome = 'ready' | 'published' | 'temporary_failure' | 'blocked' | 'uncertain_result' | 'rejected'
export type Fields = { body?: string; ai_model?: string; error_code?: string; external_reply_id?: string }
// queue_token: the ticket issued when the row was enqueued; without it the row cannot be reserved.
export type Message = { msg_id: number; read_count: number; response_id: string | null; queue_token: string | null }

export type Store = {
  read(quantity: number, visibilitySeconds: number): Promise<Message[]>
  delete(msgId: number): Promise<unknown>
  reserve(responseId: string, queueToken: string): Promise<Reserved | null>
  advance(responseId: string, leaseToken: string, status: Outcome, fields?: Fields): Promise<boolean>
}

// responseId and leaseToken let the channel ask the database for what it needs (04-02).
export type Target = { channel: 'google' | 'facebook'; externalReviewId: string; responseId: string; leaseToken: string }
// not_sent only when the adapter proves nothing reached the channel; anything else unproven is uncertain.
export type PublishResult =
  | { kind: 'published'; externalReplyId?: string }
  | { kind: 'not_sent' | 'rejected' | 'uncertain'; reason: string }
export type LookupResult = { kind: 'found'; externalReplyId?: string } | { kind: 'absent' | 'inconclusive' }
export type Channel = {
  publish(target: Target & { body: string }): Promise<PublishResult>
  lookup(target: Target): Promise<LookupResult>
}

export type Deps = { store: Store; channel: Channel; generate: (review: Review, tone: string) => Promise<ReplyResult> }

const PUBLISH_STATUS = {
  published: 'published',
  not_sent: 'temporary_failure',
  rejected: 'rejected',
  uncertain: 'uncertain_result',
} as const

/** Runs every step this consumer can reserve for one response; returns the status it left, or why it stopped. */
export async function processResponse(id: string, queueToken: string, { store, channel, generate }: Deps): Promise<string> {
  let reserved = await store.reserve(id, queueToken)
  if (!reserved) return 'skipped'
  const save = async (status: Outcome, fields?: Fields) =>
    await store.advance(id, reserved!.lease_token, status, fields) ? status : 'lease_lost'
  // Built when used: the lease token changes after 'ready'.
  const target = (): Target => ({
    channel: reserved!.channel, externalReviewId: reserved!.review.external_review_id,
    responseId: id, leaseToken: reserved!.lease_token,
  })

  if (reserved.status === 'uncertain_result') {
    // T-009: never resend before the channel confirms the reply is absent.
    const found = await channel.lookup(target()).catch((): LookupResult => ({ kind: 'inconclusive' }))
    if (found.kind === 'found') return save('published', { external_reply_id: found.externalReplyId })
    if (found.kind === 'inconclusive') return save('uncertain_result', { error_code: 'lookup_inconclusive' })
    if (await save('ready', { error_code: 'reply_absent' }) !== 'ready') return 'lease_lost'
    // After 'ready' the lease token is the ticket for this consumer to go on and publish.
    reserved = await store.reserve(id, reserved.lease_token)
  } else if (reserved.status === 'generating') {
    const { review } = reserved
    const result = await generate({
      text: review.text ?? '',
      channel: reserved.channel,
      rating: review.rating ?? undefined,
      recommendation: review.recommendation_type ?? undefined,
      authorName: review.author_name ?? undefined,
      authorId: review.author_external_id ?? undefined,
    }, reserved.tone)
    if (result.status !== 'ready') {
      return save(result.status, { error_code: result.reason, ai_model: result.attempts.at(-1)?.model })
    }
    if (await save('ready', { body: result.text, ai_model: result.model }) !== 'ready') return 'lease_lost'
    // Another consumer may win this second reservation; then it publishes and this one stops.
    // After 'ready' the lease token is the ticket for this consumer to go on and publish.
    reserved = await store.reserve(id, reserved.lease_token)
  }

  if (reserved?.status !== 'publishing' || !reserved.body) return 'skipped'
  const sent = await channel.publish({ ...target(), body: reserved.body })
    .catch((): PublishResult => ({ kind: 'uncertain', reason: 'channel_error' }))
  return sent.kind === 'published'
    ? save('published', { external_reply_id: sent.externalReplyId })
    : save(PUBLISH_STATUS[sent.kind], { error_code: sent.reason })
}

/** Reads one bounded batch; a message is removed only after its state is written. */
export async function consume(deps: Deps, batch = 3, visibilitySeconds = 300): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  for (const message of await deps.store.read(batch, visibilitySeconds)) {
    let result: string
    try {
      result = message.response_id && message.queue_token
        ? await processResponse(message.response_id, message.queue_token, deps)
        : 'invalid_message'
      await deps.store.delete(message.msg_id)
    } catch {
      // The message returns after the visibility timeout. A message failing repeatedly is
      // dropped: the state in responses stays and reconciliation requeues it.
      result = 'error'
      if (message.read_count >= 5) await deps.store.delete(message.msg_id).catch(() => {})
    }
    counts[result] = (counts[result] ?? 0) + 1
  }
  return counts
}
