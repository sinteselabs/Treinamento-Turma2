import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './reviews.css'
import { CHANNEL_LABEL, connectionProblem, connectionState, type ChannelConnection } from './connections'
import {
  DEFAULT_FILTERS, REVIEW_CHANNEL_LABEL, REVIEW_ORIGIN_LABEL, canShowAuthorHistory,
  clearAuthorFilter, filterByAuthor, loadReviews, reviewRatingLabel,
  runFirstPageLoad, runLoadMorePage,
  type ReviewChannel, type ReviewCursor, type ReviewFilters, type ReviewItem, type ReviewOrigin,
} from './reviews'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function SyncSummary({ connections }: { connections: ChannelConnection[] | null }) {
  if (!connections) return null
  const problems = connections.map(connectionProblem).filter((item): item is string => Boolean(item))
  return (
    <div aria-label="Estado de sincronização dos canais">
      <ul className="reviews-sync">
        {connections.map(connection => (
          <li key={connection.channel} className="badge">
            {CHANNEL_LABEL[connection.channel]}: {connectionState(connection)}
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
  return (
    <>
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

        <button type="button" aria-disabled={busy} onClick={() => { if (!busy) onRefresh() }}>
          Atualizar
        </button>
      </div>

      {filters.authorExternalId && (
        <div className="notice reviews-author-bar">
          <span>
            Histórico do autor no {REVIEW_CHANNEL_LABEL[filters.channel ?? 'google']}:{' '}
            <strong>{filters.authorLabel}</strong>
          </span>
          <button type="button" aria-disabled={busy} onClick={() => { if (!busy) onClearAuthor() }}>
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
    <article className="review-detail" aria-label="Detalhe da avaliação selecionada">
      <div className="card-head">
        <h2>{review.author_name?.trim() || 'Autor não informado'}</h2>
        <span className={`badge ${review.origin === 'synthetic' ? '' : 'badge-ok'}`}>
          {REVIEW_ORIGIN_LABEL[review.origin]}
        </span>
      </div>
      <div className="review-meta">
        <span>{REVIEW_CHANNEL_LABEL[review.channel]}</span>
        <span>·</span>
        <span>{reviewRatingLabel(review)}</span>
        <span>·</span>
        <span>{DATE.format(new Date(timestamp))}</span>
      </div>
      <p>{review.review_text?.trim() || 'Avaliação sem comentário.'}</p>
      {canShowAuthorHistory(review) && !isAuthorFiltered && (
        <div>
          <button type="button" aria-disabled={busy} onClick={() => { if (!busy) onAuthorHistory(review) }}>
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

      {visibleReviews === null && !loadError && <p>Carregando avaliações…</p>}

      {visibleReviews !== null && visibleReviews.length === 0 && !loadError && (
        <p className="notice">
          {filters.authorExternalId
            ? 'Nenhuma avaliação encontrada para este autor neste canal.'
            : 'Ainda não há avaliações novas para os filtros escolhidos desde a conexão.'}
        </p>
      )}

      {visibleReviews !== null && visibleReviews.length > 0 && (
        <div className="reviews-grid">
          <div>
            <ul className="reviews-list" aria-label="Lista de avaliações">
              {visibleReviews.map(review => {
                const isSelected = selected?.id === review.id
                const timestamp = review.published_at ?? review.received_at
                return (
                  <li key={review.id}>
                    <button
                      type="button"
                      className="review-card"
                      aria-pressed={isSelected}
                      onClick={() => onSelect(review)}
                    >
                      <span className="card-head">
                        <strong>{review.author_name?.trim() || 'Autor não informado'}</strong>
                        <span className="badge">{REVIEW_ORIGIN_LABEL[review.origin]}</span>
                      </span>
                      <span className="review-meta">
                        <span>{REVIEW_CHANNEL_LABEL[review.channel]}</span>
                        <span>·</span>
                        <span>{reviewRatingLabel(review)}</span>
                        <span>·</span>
                        <span>{DATE.format(new Date(timestamp))}</span>
                      </span>
                      <span>{review.review_text?.trim() || 'Avaliação sem comentário.'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {nextCursor && (
              <p>
                <button
                  type="button"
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
  connections = null,
  renderDetailFooter,
}: {
  client: SupabaseClient
  commerceId: string
  connections?: ChannelConnection[] | null
  renderDetailFooter?: (review: ReviewItem) => ReactNode
}) {
  const [filters, setFilters] = useState<ReviewFilters>(DEFAULT_FILTERS)
  const [reviews, setReviews] = useState<ReviewItem[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<ReviewCursor | null>(null)
  const [busy, setBusy] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const requestId = useRef(0)

  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])

  useEffect(() => {
    void runFirstPageLoad(
      requestId,
      { setReviews, setNextCursor, setSelectedId, setBusy, setLoadingMore, setLoadError },
      () => loadReviews(client, commerceId, filters, null),
    )
  }, [client, commerceId, filters, refreshKey])

  const loadMore = () => {
    if (!nextCursor || busy || loadingMore) return
    void runLoadMorePage(
      requestId,
      { setReviews, setNextCursor, setLoadingMore, setLoadError },
      () => loadReviews(client, commerceId, filters, nextCursor),
    )
  }

  return (
    <ReviewsView
      reviews={reviews}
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
      renderDetailFooter={renderDetailFooter}
    />
  )
}
