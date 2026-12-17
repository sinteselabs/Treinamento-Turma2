import type { SupabaseClient } from '@supabase/supabase-js'

// 03-04 · FR-02 / FR-05 / UC-02 / D-004 / D-008 / D-011 / NFR-04:
// Paginated reviews and author history over public.list_reviews (03-07).
export type ReviewChannel = 'google' | 'facebook'
export type ReviewOrigin = 'synthetic' | 'live'

export type ReviewCursor = {
  received_at: string
  id: string
}

export type ReviewItem = {
  id: string
  external_review_id: string
  channel: ReviewChannel
  origin: ReviewOrigin
  received_at: string
  published_at: string | null
  author_name: string | null
  author_external_id: string | null
  rating: number | null
  recommendation_type: 'positive' | 'negative' | null
  review_text: string | null
}

export type InboxCounts = { total: number; answered: number; pending: number; negative: number }
export type ReviewsPage = {
  counts?: InboxCounts
  reviews: ReviewItem[]
  next_cursor: ReviewCursor | null
}

export type ReviewFilters = {
  state?: 'pending' | 'answered' | 'negative'
  days?: number
  channel: ReviewChannel | null
  origin: ReviewOrigin | null
  authorExternalId: string | null
  authorLabel: string | null
  limit: number
}

export const DEFAULT_FILTERS: ReviewFilters = {
  channel: null,
  origin: null,
  authorExternalId: null,
  authorLabel: null,
  limit: 50,
}

export const REVIEW_CHANNEL_LABEL: Record<ReviewChannel, string> = {
  google: 'Google',
  facebook: 'Facebook',
}

export const REVIEW_ORIGIN_LABEL: Record<ReviewOrigin, string> = {
  synthetic: 'Modo simulado',
  live: 'Conta real',
}

export function listReviewsArgs(
  commerceId: string,
  filters: ReviewFilters,
  cursor: ReviewCursor | null = null,
) {
  const limit = Math.min(100, Math.max(1, Math.trunc(filters.limit || 50)))
  const authorId = filters.channel && filters.authorExternalId?.trim()
    ? filters.authorExternalId.trim()
    : null
  return {
    p_commerce_id: commerceId,
    p_limit: limit,
    p_cursor: cursor,
    p_channel: filters.channel,
    p_origin: filters.origin,
    p_author_external_id: authorId,
  }
}

export async function loadReviews(
  client: SupabaseClient,
  commerceId: string,
  filters: ReviewFilters,
  cursor: ReviewCursor | null = null,
): Promise<ReviewsPage> {
  const { data, error } = await client.rpc(
    'review_inbox',
    { ...listReviewsArgs(commerceId, filters, cursor), p_state: filters.state ?? null, p_days: filters.days ?? null },
  )
  if (error) throw error
  const page = (data ?? {}) as Partial<ReviewsPage>
  return {
    counts: page.counts,
    reviews: Array.isArray(page.reviews) ? page.reviews : [],
    next_cursor: page.next_cursor ?? null,
  }
}

// 03-07 / D-004: author history requires a reliable external ID on that channel, never name matching.
export function canShowAuthorHistory(review: ReviewItem): boolean {
  return typeof review.author_external_id === 'string' && review.author_external_id.trim() !== ''
}

export function filterByAuthor(current: ReviewFilters, review: ReviewItem): ReviewFilters {
  if (!canShowAuthorHistory(review)) return current
  return {
    ...current,
    channel: review.channel,
    authorExternalId: review.author_external_id!.trim(),
    authorLabel: review.author_name?.trim() || review.author_external_id!.trim(),
  }
}

export function clearAuthorFilter(current: ReviewFilters): ReviewFilters {
  return { ...current, authorExternalId: null, authorLabel: null }
}

// Appends page items without duplicating IDs if new reviews arrived between cursor reads.
export function mergeReviewPages(existing: ReviewItem[], incoming: ReviewItem[]): ReviewItem[] {
  const seen = new Set(existing.map(item => item.id))
  return [...existing, ...incoming.filter(item => !seen.has(item.id))]
}

export function reviewRatingLabel(review: ReviewItem): string {
  if (review.rating !== null) return `${review.rating} ${review.rating === 1 ? 'estrela' : 'estrelas'}`
  if (review.recommendation_type === 'positive') return 'Recomenda'
  if (review.recommendation_type === 'negative') return 'Não recomenda'
  return 'Sem avaliação numérica'
}

export function reviewsErrorMessage(error: { code?: string } | null): string {
  if (!error) return ''
  if (error.code === '42501') return 'Você não tem permissão para ver as avaliações deste comércio.'
  if (error.code === '28000') return 'Sua sessão expirou. Entre novamente.'
  if (error.code === '22023') return 'Filtros ou página inválidos. Recarregue a lista.'
  return 'Não foi possível carregar as avaliações. Tente novamente.'
}

export type ReviewsLoadIO = {
  setReviews: (change: ReviewItem[] | null | ((current: ReviewItem[] | null) => ReviewItem[] | null)) => void
  setNextCursor: (cursor: ReviewCursor | null) => void
  setSelectedId: (id: string | null) => void
  setBusy: (busy: boolean) => void
  setLoadingMore: (loading: boolean) => void
  setLoadError: (message: string) => void
}

// Clears the previous list immediately so stale items from another filter or
// refresh never remain visible while the new query is in flight (PR #102 review).
export async function runFirstPageLoad(
  requestId: { current: number },
  io: ReviewsLoadIO,
  call: (isCurrent: () => boolean) => Promise<ReviewsPage>,
): Promise<boolean> {
  const id = ++requestId.current
  const isCurrent = () => requestId.current === id
  io.setReviews(null)
  io.setNextCursor(null)
  io.setSelectedId(null)
  io.setBusy(true)
  io.setLoadingMore(false)
  io.setLoadError('')
  try {
    const page = await call(isCurrent)
    if (!isCurrent()) return false
    io.setReviews(page.reviews)
    io.setNextCursor(page.next_cursor)
    io.setSelectedId(page.reviews[0]?.id ?? null)
    return true
  } catch (error) {
    if (!isCurrent()) return false
    const err = (typeof error === 'object' && error !== null ? error : {}) as { code?: string }
    io.setLoadError(reviewsErrorMessage(err))
    return false
  } finally {
    if (isCurrent()) io.setBusy(false)
  }
}

export async function runLoadMorePage(
  requestId: { current: number },
  io: Pick<ReviewsLoadIO, 'setReviews' | 'setNextCursor' | 'setLoadingMore' | 'setLoadError'>,
  call: (isCurrent: () => boolean) => Promise<ReviewsPage>,
): Promise<boolean> {
  const id = requestId.current
  const isCurrent = () => requestId.current === id
  io.setLoadingMore(true)
  io.setLoadError('')
  try {
    const page = await call(isCurrent)
    if (!isCurrent()) return false
    io.setReviews(current => mergeReviewPages(current ?? [], page.reviews))
    io.setNextCursor(page.next_cursor)
    return true
  } catch (error) {
    if (!isCurrent()) return false
    const err = (typeof error === 'object' && error !== null ? error : {}) as { code?: string }
    io.setLoadError(reviewsErrorMessage(err))
    return false
  } finally {
    if (isCurrent()) io.setLoadingMore(false)
  }
}
