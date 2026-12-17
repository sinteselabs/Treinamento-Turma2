// 04-02 · D-008 / D-009 / T-009 / T-010: the channel of the automation consumer, backed by the
// simulated adapters of 03-08 (02-02 Google, 02-04 Meta). Nothing reaches Google or Facebook:
// a connection that is not a connected simulated one yields `channel_unavailable`.
import type { Channel, LookupResult, PublishResult, Target } from '../../automation-consumer/consume.ts'
import { get_reply as getGoogle, publish_reply as publishGoogle, ReplyNotFoundError,
  type GoogleReplyStore } from '../../google-reviews/replies.ts'
import { get_reply as getMeta, publish_reply as publishMeta, type MetaReplyStore } from '../../meta-reviews/replies.ts'
import { MetaContractError } from '../../meta-reviews/index.ts'
import { classifyPublishError } from '../../response-actions/index.ts'

/** Row returned by automation_channel_context (null when nothing may be sent). */
export type ChannelContext = {
  commerce_id: string; response_id: string; channel: 'google' | 'facebook'
  external_account_id: string | null; connected_at: string
  external_review_id: string; review_text: string | null; rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  published_at: string | null; received_at: string
}

// The simulators accept one fixed account per channel; connect_simulated_channel stores none.
// ponytail: assumption to confirm with Calderón (see spec 04-02, questions).
const SIMULATED_ACCOUNT = { google: 'account-synthetic-google', facebook: 'page-synthetic-001' } as const

// Same volatile "remote side" as response-actions: lost when the isolate restarts, so an absent
// reply is never proof that nothing was written (see lookup below).
const googleStore: GoogleReplyStore = new Map()
const metaStore: MetaReplyStore = new Map()

function adapterInput(ctx: ChannelContext) {
  const account = ctx.external_account_id ?? SIMULATED_ACCOUNT[ctx.channel]
  const catalog = [{
    external_id: ctx.external_review_id, channel: ctx.channel, origin: 'synthetic',
    commerce_id: ctx.commerce_id, page_id: account, text: ctx.review_text, rating: ctx.rating,
    recommendation: ctx.recommendation_type, author_label: null, author_external_id: null,
    published_at: ctx.published_at, received_at: ctx.received_at,
  }]
  const base = { commerce_id: ctx.commerce_id, external_account_id: account,
    access_token: 'valid-synthetic-token', connected_at: ctx.connected_at, mode: 'simulated' as const }
  return { catalog, google: base,
    meta: { ...base, scopes: ['pages_read_user_content', 'pages_manage_engagement'] } }
}

/** Confirmed refusal (review gone), as opposed to a failure that may be retried. */
const isRefusal = (cause: unknown) =>
  cause instanceof ReplyNotFoundError || (cause instanceof MetaContractError && cause.code === 'not_found')

export function simulatedChannel(getContext: (target: Target) => Promise<ChannelContext | null>): Channel {
  return {
    async publish(target): Promise<PublishResult> {
      const ctx = await getContext(target)
      if (!ctx) return { kind: 'not_sent', reason: 'channel_unavailable' }
      const { catalog, google, meta } = adapterInput(ctx)
      try {
        if (ctx.channel === 'google') {
          publishGoogle({ connection: google, review_external_id: ctx.external_review_id, text: target.body, catalog }, googleStore)
          return { kind: 'published' } // Google replies carry no ID of their own
        }
        const reply = publishMeta({ connection: meta, review_external_id: ctx.external_review_id,
          text: target.body, idempotency_key: target.responseId, catalog }, metaStore)
        return { kind: 'published', externalReplyId: reply.reply_id }
      } catch (cause) {
        if (isRefusal(cause)) return { kind: 'rejected', reason: 'review_removed' }
        return classifyPublishError(cause) === 'failed'
          ? { kind: 'not_sent', reason: 'publish_failed' }
          : { kind: 'uncertain', reason: 'publish_unconfirmed' }
      }
    },
    async lookup(target): Promise<LookupResult> {
      const ctx = await getContext(target)
      if (!ctx) return { kind: 'inconclusive' }
      const { catalog, google, meta } = adapterInput(ctx)
      try {
        if (ctx.channel === 'google') {
          getGoogle({ connection: google, review_external_id: ctx.external_review_id, catalog }, googleStore)
          return { kind: 'found' }
        }
        return { kind: 'found', externalReplyId: getMeta({ connection: meta, idempotency_key: target.responseId, catalog }, metaStore).reply_id }
      } catch {
        // Volatile simulator: not finding the reply does not prove it was never written (03-08).
        return { kind: 'inconclusive' }
      }
    },
  }
}
