import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './reviews.css'
import type { Permission } from './access'
import { CHANNEL_LABEL, connectionProblem, connectionState, type ChannelConnection } from './connections'
import { ChannelIcon } from './ConnectionsScreen'
import { ReviewResponsePanel } from './ReviewResponsePanel'
import { DemoReviews } from './DemoReviews'
import {
  RESPONSE_STATUS_LABEL, loadResponsesForReviews, syncPageResponses, type ReviewResponse,
} from './responses'
import {
  DEFAULT_FILTERS, REVIEW_CHANNEL_LABEL, REVIEW_ORIGIN_LABEL, canShowAuthorHistory,
  clearAuthorFilter, filterByAuthor, loadReviews, reviewRatingLabel,
  runFirstPageLoad, runLoadMorePage,
  type InboxCounts, type ReviewChannel, type ReviewCursor, type ReviewFilters, type ReviewItem, type ReviewOrigin,
} from './reviews'

const NO_PERMISSIONS: Record<Permission, boolean> = {
  view_reviews: false,
  write_responses: false,
  publish_responses: false,
  edit_responses: false,
  delete_responses: false,
  configure_automation: false,
}

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

const SYNC_TONE: Record<ChannelConnection['status'], string> = {
  connected: 'badge-ok',
  pending: 'badge-neutral',
  disconnected: 'badge-neutral',
  expired: 'badge-alert',
  error: 'badge-alert',
}

export function SyncSummary({ connections }: { connections: ChannelConnection[] | null }) {
  if (!connections) return null
  const problems = connections.map(connectionProblem).filter((item): item is string => Boolean(item))
  return (
    <div className="reviews-sync-wrap" aria-label="Estado de sincronização dos canais">
      <ul className="reviews-sync">
        {connections.map(connection => (
          <li key={connection.channel} className={`badge ${SYNC_TONE[connection.status]}`}>
            <ChannelIcon channel={connection.channel} className="badge-icon" />
            <span>{CHANNEL_LABEL[connection.channel]}: {connectionState(connection)}</span>
          </li>
        ))}
      </ul>
      {problems.map(problem => <p key={problem} className="alert">{problem}</p>)}
    </div>
  )
}

export function ReviewsToolbar({
  filters,
  busy,
  onFilterChange,
  onRefresh,
  onClearAuthor,
}: {
  filters: ReviewFilters
  busy: boolean
  onFilterChange: (next: ReviewFilters) => void
  onRefresh: () => void
  onClearAuthor: () => void
}) {
  const hasFilters = Boolean(filters.state || filters.days || filters.channel || filters.origin || filters.authorExternalId)
  return (
    <>
      <div className="reviews-toolbar">
        <div className="reviews-filters">
          <label>
            Canal
            <select
              value={filters.channel ?? ''}
              disabled={busy}
              onChange={event => {
                const value = (event.target.value || null) as ReviewChannel | null
                // Author external ID belongs to a single channel; clear it when changing channel.
                onFilterChange({
                  ...filters,
                  channel: value,
                  authorExternalId: null,
                  authorLabel: null,
                })
              }}
            >
              <option value="">Todos os canais</option>
              <option value="google">Google</option>
              <option value="facebook">Facebook</option>
            </select>
          </label>

          <label>Período
            <select value={filters.days ?? ''} disabled={busy}
              onChange={e => onFilterChange({ ...filters, days: Number(e.target.value) || undefined })}>
              <option value="">Todo o período</option>
              {[7, 30, 90].map(days => <option key={days} value={days}>Últimos {days} dias</option>)}
            </select>
          </label>
          <details>
          <summary>Mais filtros{filters.origin ? ' • ' + REVIEW_ORIGIN_LABEL[filters.origin] : ''}</summary>
          <label>
            Origem
            <select
              value={filters.origin ?? ''}
              disabled={busy}
              onChange={event => {
                const value = (event.target.value || null) as ReviewOrigin | null
                onFilterChange({ ...filters, origin: value })
              }}
            >
              <option value="">Todas as origens</option>
              <option value="synthetic">Modo simulado</option>
              <option value="live">Conta real</option>
            </select>
          </label>

          <label>
            Itens por página
            <select
              value={String(filters.limit)}
              disabled={busy}
              onChange={event => {
                onFilterChange({ ...filters, limit: Number(event.target.value) || 50 })
              }}
            >
              <option value="20">20</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </label>
          </details>
        </div>

        <div className="reviews-toolbar-actions">
          {hasFilters && (
            <button
              type="button"
              className="button-outline"
              aria-disabled={busy}
              onClick={() => { if (!busy) onFilterChange(DEFAULT_FILTERS) }}
            >
              Limpar filtros
            </button>
          )}
          <button
            type="button"
            className="button-outline"
            aria-disabled={busy}
            onClick={() => { if (!busy) onRefresh() }}
          >
            Atualizar
          </button>
        </div>
      </div>

      {filters.authorExternalId && (
        <div className="notice reviews-author-bar">
          <span>
            Histórico do autor no {REVIEW_CHANNEL_LABEL[filters.channel ?? 'google']}:{' '}
            <strong>{filters.authorLabel}</strong>
          </span>
          <button type="button" className="button-outline" aria-disabled={busy} onClick={() => { if (!busy) onClearAuthor() }}>
            Voltar para todas as avaliações
          </button>
        </div>
      )}
    </>
  )
}

export function ReviewDetail({
  review,
  busy,
  isAuthorFiltered,
  onAuthorHistory,
  detailFooter,
}: {
  review: ReviewItem | null
  busy: boolean
  isAuthorFiltered: boolean
  onAuthorHistory: (review: ReviewItem) => void
  detailFooter?: ReactNode
}) {
  if (!review) {
    return (
      <div className="review-detail">
        <p>Selecione uma avaliação da lista para ver os detalhes.</p>
      </div>
    )
  }
  const timestamp = review.published_at ?? review.received_at
  return (
    <article tabIndex={-1} className="review-detail" aria-label="Detalhe da avaliação selecionada">
      <div className="card-head">
        <div className="review-author-head">
          <ChannelIcon channel={review.channel} className="channel-icon" />
          <h2>{review.author_name?.trim() || 'Autor não informado'}</h2>
        </div>
        <span className={`badge ${review.origin === 'synthetic' ? 'badge-neutral' : 'badge-ok'}`}>
          {REVIEW_ORIGIN_LABEL[review.origin]}
        </span>
      </div>
      <div className="review-meta">
        <span className="badge badge-neutral">{REVIEW_CHANNEL_LABEL[review.channel]}</span>
        <span className="badge badge-rating">{reviewRatingLabel(review)}</span>
        <span>{DATE.format(new Date(timestamp))}</span>
      </div>
      <p className="review-quote">{review.review_text?.trim() || 'Avaliação sem comentário.'}</p>
      {canShowAuthorHistory(review) && !isAuthorFiltered && (
        <div>
          <button type="button" className="button-outline" aria-disabled={busy} onClick={() => { if (!busy) onAuthorHistory(review) }}>
            Ver histórico deste autor
          </button>
        </div>
      )}
      {detailFooter}
    </article>
  )
}

export function ReviewsView({
  reviews,
  responsesByReview = {},
  selectedId,
  filters,
  nextCursor,
  busy,
  loadingMore,
  loadError,
  connections,
  onFilterChange,
  onRefresh,
  onClearAuthor,
  onSelect,
  onAuthorHistory,
  onLoadMore,
  renderDetailFooter,
}: {
  reviews: ReviewItem[] | null
  responsesByReview?: Record<string, ReviewResponse>
  selectedId: string | null
  filters: ReviewFilters
  nextCursor: ReviewCursor | null
  busy: boolean
  loadingMore: boolean
  loadError: string
  connections: ChannelConnection[] | null
  onFilterChange: (next: ReviewFilters) => void
  onRefresh: () => void
  onClearAuthor: () => void
  onSelect: (review: ReviewItem) => void
  onAuthorHistory: (review: ReviewItem) => void
  onLoadMore: () => void
  renderDetailFooter?: (review: ReviewItem) => ReactNode
}) {
  const refreshing = busy && !loadingMore
  const visibleReviews = refreshing ? null : reviews
  const selected = visibleReviews?.find(item => item.id === selectedId) ?? visibleReviews?.[0] ?? null
  return (
    <>
      <SyncSummary connections={connections} />
      <ReviewsToolbar
        filters={filters}
        busy={busy}
        onFilterChange={onFilterChange}
        onRefresh={onRefresh}
        onClearAuthor={onClearAuthor}
      />

      {loadError && (
        <div className="alert">
          <p>{loadError}</p>
          <button type="button" aria-disabled={busy} onClick={() => { if (!busy) onRefresh() }}>
            Tentar novamente
          </button>
        </div>
      )}

      {visibleReviews === null && !loadError && (
        <div className="reviews-empty">
          <p>Carregando avaliações…</p>
        </div>
      )}

      {visibleReviews !== null && visibleReviews.length === 0 && !loadError && (
        <div className="reviews-empty">
          <h2>{filters.authorExternalId ? 'Sem avaliações para este autor' : 'Nenhuma avaliação para exibir'}</h2>
          <p>
            {filters.authorExternalId
              ? 'Nenhuma avaliação encontrada para este autor neste canal.'
              : 'Ainda não há avaliações novas para os filtros escolhidos desde a conexão.'}
          </p>
          <p className="muted">
            As avaliações passam a entrar aqui após a conexão e sincronização dos canais. Você também pode ajustar as regras de resposta automática em Respostas automáticas.
          </p>
          <div className="inline-actions">
            {(filters.channel || filters.origin || filters.authorExternalId) && (
              <button
                type="button"
                className="button-outline"
                aria-disabled={busy}
                onClick={() => { if (!busy) onFilterChange(DEFAULT_FILTERS) }}
              >
                Limpar filtros
              </button>
            )}
            <a href="#/automacao" className="action-link">Configurar respostas automáticas</a>
          </div>
        </div>
      )}

      {visibleReviews !== null && visibleReviews.length > 0 && (
        <div className="reviews-grid">
          <div className="reviews-list-col">
            <ul className="reviews-list" aria-label="Lista de avaliações">
              {visibleReviews.map(review => {
                const isSelected = selected?.id === review.id
                const timestamp = review.published_at ?? review.received_at
                const reply = responsesByReview[review.id]
                return (
                  <li key={review.id}>
                    <button
                      type="button"
                      className="review-card"
                      aria-pressed={isSelected}
                      onClick={() => {
                        onSelect(review)
                        if (window.matchMedia('(max-width: 64rem)').matches) {
                          requestAnimationFrame(() => document.querySelector<HTMLElement>('article.review-detail')?.focus())
                        }
                      }}
                    >
                      <span className="card-head">
                        <span className="review-author-head">
                          <ChannelIcon channel={review.channel} className="badge-icon" />
                          <strong>{review.author_name?.trim() || 'Autor não informado'}</strong>
                        </span>
                        <span className={`badge ${review.origin === 'synthetic' ? 'badge-neutral' : 'badge-ok'}`}>
                          {REVIEW_ORIGIN_LABEL[review.origin]}
                        </span>
                      </span>
                      <span className="review-meta">
                        <span className="badge badge-rating">{reviewRatingLabel(review)}</span>
                        <span>{DATE.format(new Date(timestamp))}</span>
                        {reply && reply.status !== 'deleted' && (
                          <span className={`badge ${reply.status === 'published' ? 'badge-ok' : 'badge-neutral'}`}>
                            {RESPONSE_STATUS_LABEL[reply.status]}
                          </span>
                        )}
                      </span>
                      <span className="review-excerpt">{review.review_text?.trim() || 'Avaliação sem comentário.'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {nextCursor && (
              <p className="reviews-load-more">
                <button
                  type="button"
                  className="button-outline"
                  aria-disabled={busy || loadingMore}
                  onClick={() => { if (!busy && !loadingMore) onLoadMore() }}
                >
                  {loadingMore ? 'Carregando mais…' : 'Carregar mais'}
                </button>
              </p>
            )}
          </div>

          <ReviewDetail
            review={selected}
            busy={busy}
            isAuthorFiltered={Boolean(filters.authorExternalId)}
            onAuthorHistory={onAuthorHistory}
            detailFooter={selected ? renderDetailFooter?.(selected) : undefined}
          />
        </div>
      )}
    </>
  )
}

export function ReviewsScreen({
  client,
  commerceId,
  onPending,
  permissions = NO_PERMISSIONS,
  connections = null,
  renderDetailFooter,
}: {
  client: SupabaseClient
  commerceId: string
  onPending?: (count: number) => void
  permissions?: Record<Permission, boolean>
  connections?: ChannelConnection[] | null
  renderDetailFooter?: (review: ReviewItem) => ReactNode
}) {
  const [assisted, setAssisted] = useState(false)
  useEffect(() => {
    if (!permissions.write_responses) return
    let active = true
    Promise.resolve(client.rpc('assisted_replies', { p_commerce_id: commerceId }))
      .then(({ data }) => { if (active) setAssisted(data === true) })
      .catch(() => { /* A escrita manual continua disponível. */ })
    return () => { active = false }
  }, [client, commerceId, permissions.write_responses])
  const [counts, setCounts] = useState<InboxCounts>()
  const [creating, setCreating] = useState(false)
  const [demoError, setDemoError] = useState('')
  const [filters, setFilters] = useState<ReviewFilters>(DEFAULT_FILTERS)
  const [reviews, setReviews] = useState<ReviewItem[] | null>(null)
  const [responsesByReview, setResponsesByReview] = useState<Record<string, ReviewResponse>>({})
  const [knownResponseIds, setKnownResponseIds] = useState<ReadonlySet<string>>(() => new Set())
  const [responsesError, setResponsesError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<ReviewCursor | null>(null)
  const [busy, setBusy] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => {
    if (counts && !filters.channel && !filters.days && !filters.origin && !filters.authorExternalId && !busy && !loadError) {
      onPending?.(counts.pending)
    }
  }, [counts, filters, onPending, busy, loadError])
  const requestId = useRef(0)

  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])

  useEffect(() => {
    setResponsesByReview({})
    setKnownResponseIds(new Set())
    setResponsesError('')
    void runFirstPageLoad(
      requestId,
      { setReviews, setNextCursor, setSelectedId, setBusy, setLoadingMore, setLoadError },
      async isCurrent => {
        const page = await loadReviews(client, commerceId, filters, null)
        if (isCurrent()) setCounts(page.counts)
        if (!isCurrent()) return page
        const result = await syncPageResponses(client, commerceId, page.reviews.map(item => item.id))
        if (!isCurrent()) return page
        if (result.ok) {
          setResponsesByReview(result.byReview)
          setKnownResponseIds(result.knownIds)
          setResponsesError('')
        } else {
          setResponsesByReview({})
          setKnownResponseIds(new Set())
          setResponsesError(result.error)
        }
        return page
      },
    )
  }, [client, commerceId, filters, refreshKey])

  const loadMore = () => {
    if (!nextCursor || busy || loadingMore) return
    void runLoadMorePage(
      requestId,
      { setReviews, setNextCursor, setLoadingMore, setLoadError },
      async isCurrent => {
        const page = await loadReviews(client, commerceId, filters, nextCursor)
        if (!isCurrent()) return page
        const result = await syncPageResponses(client, commerceId, page.reviews.map(item => item.id))
        if (!isCurrent()) return page
        if (result.ok) {
          setResponsesByReview(current => ({ ...current, ...result.byReview }))
          setKnownResponseIds(current => new Set([...current, ...result.knownIds]))
          setResponsesError('')
        } else {
          setResponsesError(result.error)
        }
        return page
      },
    )
  }

  const reloadReviewResponse = async (reviewId: string): Promise<ReviewResponse | null> => {
    const map = await loadResponsesForReviews(client, commerceId, [reviewId])
    const latest = map[reviewId] ?? null
    setKnownResponseIds(current => new Set([...current, reviewId]))
    setResponsesError('')
    setResponsesByReview(current => {
      if (latest) return { ...current, [reviewId]: latest }
      const next = { ...current }
      delete next[reviewId]
      return next
    })
    return latest
  }

  const demo = connections?.find(c => c.mode === 'simulated' && c.status === 'connected')
  const empty = !busy && !loadError && reviews?.length === 0 && !filters.channel && !filters.origin &&
    !filters.authorExternalId && !filters.days && !filters.state
  if (empty) return <>
    <SyncSummary connections={connections} />
    {demo && <section className="reviews-empty">
    <p className="eyebrow">Experimentar uma avaliação</p>
    <h2>Tudo pronto para receber avaliações!</h2>
    <p>{CHANNEL_LABEL[demo.channel]} está em modo simulado. Experimente responder sem publicar fora do Mesa10.</p>
    <button className="primary" disabled={creating} onClick={async () => {
      setCreating(true)
      setDemoError('')
      try {
        const { error } = await client.rpc('create_demo_review', { p_commerce_id: commerceId, p_channel: demo.channel })
        if (error) throw error
        refresh()
      } catch {
        setDemoError('Não foi possível gerar a demonstração. Confira a conexão e tente novamente.')
      } finally {
        setCreating(false)
      }
    }}>Gerar avaliação de demonstração</button>
    <p role="status">{demoError}</p>
    </section>}
    <ReviewsToolbar filters={filters} busy={busy} onFilterChange={setFilters}
      onRefresh={refresh} onClearAuthor={() => setFilters(clearAuthorFilter)} />
    <DemoReviews />
  </>
  return <>
    {counts && !loadError && <div className="inbox-counts" role="group" aria-label="Filtrar avaliações">
      {([['total', 'Todas'], ['pending', 'Pendentes'], ['answered', 'Respondidas'], ['negative', 'Negativas']] as const)
        .map(([key, label]) => <button key={key} disabled={busy}
          aria-pressed={(filters.state ?? 'total') === key}
          onClick={() => setFilters({ ...filters, state: key === 'total' ? undefined : key })}>
          <strong>{counts[key]}</strong>{label}
        </button>)}
    </div>}
    <ReviewsView
      reviews={reviews}
      responsesByReview={responsesByReview}
      selectedId={selectedId}
      filters={filters}
      nextCursor={nextCursor}
      busy={busy}
      loadingMore={loadingMore}
      loadError={loadError}
      connections={connections}
      onFilterChange={setFilters}
      onRefresh={refresh}
      onClearAuthor={() => setFilters(clearAuthorFilter)}
      onSelect={review => setSelectedId(review.id)}
      onAuthorHistory={review => setFilters(current => filterByAuthor(current, review))}
      onLoadMore={loadMore}
      renderDetailFooter={review => (
        <>
          <ReviewResponsePanel
            key={review.id}
            client={client}
            commerceId={commerceId}
            reviewId={review.id}
            assisted={assisted && review.origin === 'synthetic'}
            initialResponse={responsesByReview[review.id] ?? null}
            responseKnown={knownResponseIds.has(review.id)}
            responseLoadError={knownResponseIds.has(review.id) ? '' : responsesError}
            permissions={permissions}
            onResponseUpdated={updated => {
              if ((updated.status === 'published') !== (responsesByReview[review.id]?.status === 'published')) refresh()
              setKnownResponseIds(current => new Set([...current, review.id]))
              setResponsesByReview(current => ({ ...current, [review.id]: updated }))
            }}
            onReloadReview={() => reloadReviewResponse(review.id)}
          />
          {renderDetailFooter?.(review)}
        </>
      )}
    />
  </>
}
