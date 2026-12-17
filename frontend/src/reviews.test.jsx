import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  DEFAULT_FILTERS, canShowAuthorHistory, clearAuthorFilter, filterByAuthor, listReviewsArgs,
  loadReviews, mergeReviewPages, reviewRatingLabel, reviewsErrorMessage,
  runFirstPageLoad, runLoadMorePage,
} from './reviews'
import { ReviewsView } from './ReviewsScreen'

const sampleReview = over => ({
  id: 'rev-1',
  external_review_id: 'ext-1',
  channel: 'google',
  origin: 'synthetic',
  received_at: '2026-12-16T20:00:00Z',
  published_at: '2026-12-16T19:55:00Z',
  author_name: 'Maria',
  author_external_id: 'author-42',
  rating: 5,
  recommendation_type: null,
  review_text: 'Atendimento ótimo!',
  ...over,
})

test('03-04 · 03-07 · parâmetros da RPC respeitam limite até 100, filtros e cursor', async () => {
  expect(listReviewsArgs('c1', { ...DEFAULT_FILTERS, limit: 150 }, null)).toEqual({
    p_commerce_id: 'c1',
    p_limit: 100,
    p_cursor: null,
    p_channel: null,
    p_origin: null,
    p_author_external_id: null,
  })

  // ID externo do autor só é enviado junto do canal.
  expect(listReviewsArgs('c1', { ...DEFAULT_FILTERS, authorExternalId: 'author-42' })).toMatchObject({
    p_channel: null,
    p_author_external_id: null,
  })

  const cursor = { received_at: '2026-12-16T20:00:00Z', id: 'rev-1' }
  const calls = []
  const client = {
    rpc: async (name, args) => {
      calls.push([name, args])
      return { data: { reviews: [sampleReview()], next_cursor: null }, error: null }
    },
  }
  const page = await loadReviews(
    client,
    'c1',
    { channel: 'google', origin: 'synthetic', authorExternalId: 'author-42', authorLabel: 'Maria', limit: 50 },
    cursor,
  )
  expect(page.reviews).toHaveLength(1)
  expect(calls).toEqual([
    [
      'review_inbox',
      {
        p_state: null, p_days: null,
        p_commerce_id: 'c1',
        p_limit: 50,
        p_cursor: cursor,
        p_channel: 'google',
        p_origin: 'synthetic',
        p_author_external_id: 'author-42',
      },
    ],
  ])
})

test('03-04 · D-004 · histórico de autor exige ID externo confiável e nunca usa apenas o nome', () => {
  const withId = sampleReview({ channel: 'facebook', author_name: 'Maria', author_external_id: 'fb-99' })
  const withoutId = sampleReview({ author_name: 'Maria', author_external_id: '   ' })
  expect(canShowAuthorHistory(withId)).toBe(true)
  expect(canShowAuthorHistory(withoutId)).toBe(false)

  const filtered = filterByAuthor(DEFAULT_FILTERS, withId)
  expect(filtered).toMatchObject({
    channel: 'facebook',
    authorExternalId: 'fb-99',
    authorLabel: 'Maria',
  })
  expect(filterByAuthor(DEFAULT_FILTERS, withoutId)).toEqual(DEFAULT_FILTERS)
  expect(clearAuthorFilter(filtered)).toMatchObject({
    channel: 'facebook',
    authorExternalId: null,
    authorLabel: null,
  })
})

test('03-04 · paginação evita duplicatas, formata nota/recomendação e mapeia erros', () => {
  const merged = mergeReviewPages(
    [sampleReview({ id: 'rev-1' })],
    [sampleReview({ id: 'rev-1' }), sampleReview({ id: 'rev-2' })],
  )
  expect(merged.map(item => item.id)).toEqual(['rev-1', 'rev-2'])

  expect(reviewRatingLabel(sampleReview({ rating: 1 }))).toBe('1 estrela')
  expect(reviewRatingLabel(sampleReview({ rating: 4 }))).toBe('4 estrelas')
  expect(reviewRatingLabel(sampleReview({ rating: null, recommendation_type: 'positive' }))).toBe('Recomenda')
  expect(reviewRatingLabel(sampleReview({ rating: null, recommendation_type: 'negative' }))).toBe('Não recomenda')

  expect(reviewsErrorMessage({ code: '42501' })).toContain('permissão')
  expect(reviewsErrorMessage({ code: '28000' })).toContain('sessão expirou')
  expect(reviewsErrorMessage({ code: '22023' })).toContain('inválidos')
  expect(reviewsErrorMessage({})).toContain('Tente novamente')
})

test('03-04 · tela mostra origem simulada/real, detalhe, histórico condicional e paginação', () => {
  const html = renderToStaticMarkup(
    <ReviewsView
      reviews={[
        sampleReview({ id: 'rev-1', origin: 'synthetic', author_external_id: 'author-42' }),
        sampleReview({
          id: 'rev-2',
          channel: 'facebook',
          origin: 'live',
          author_name: null,
          author_external_id: null,
          rating: null,
          recommendation_type: 'positive',
          review_text: null,
        }),
      ]}
      selectedId="rev-1"
      filters={DEFAULT_FILTERS}
      nextCursor={{ received_at: '2026-12-16T19:00:00Z', id: 'rev-2' }}
      busy={false}
      loadingMore={false}
      loadError=""
      connections={[
        {
          channel: 'google',
          status: 'connected',
          mode: 'simulated',
          external_account_name: 'Perfil de demonstração',
          connected_at: '2026-12-16T18:00:00Z',
          last_sync_at: null,
          last_sync_status: null,
          error_code: null,
        },
        {
          channel: 'facebook',
          status: 'error',
          mode: 'simulated',
          external_account_name: null,
          connected_at: null,
          last_sync_at: null,
          last_sync_status: 'error',
          error_code: 'rate_limited',
        },
      ]}
      onFilterChange={() => {}}
      onRefresh={() => {}}
      onClearAuthor={() => {}}
      onSelect={() => {}}
      onAuthorHistory={() => {}}
      onLoadMore={() => {}}
    />,
  )
  expect(html).toContain('Modo simulado')
  expect(html).toContain('Conta real')
  expect(html).toContain('Recomenda')
  expect(html).toContain('Autor não informado')
  expect(html).toContain('Avaliação sem comentário.')
  expect(html).toContain('Ver histórico deste autor')
  expect(html).toContain('Carregar mais')
  expect(html).toContain('Facebook: a última leitura falhou porque o canal limitou')

  // Sem ID externo confiável no selecionado, não oferece histórico.
  const noHistoryHtml = renderToStaticMarkup(
    <ReviewsView
      reviews={[sampleReview({ id: 'rev-2', author_external_id: null })]}
      selectedId="rev-2"
      filters={DEFAULT_FILTERS}
      nextCursor={null}
      busy={false}
      loadingMore={false}
      loadError=""
      connections={null}
      onFilterChange={() => {}}
      onRefresh={() => {}}
      onClearAuthor={() => {}}
      onSelect={() => {}}
      onAuthorHistory={() => {}}
      onLoadMore={() => {}}
    />,
  )
  expect(noHistoryHtml).not.toContain('Ver histórico deste autor')
  expect(noHistoryHtml).not.toContain('Carregar mais')

  const emptyHtml = renderToStaticMarkup(
    <ReviewsView
      reviews={[]}
      selectedId={null}
      filters={DEFAULT_FILTERS}
      nextCursor={null}
      busy={false}
      loadingMore={false}
      loadError=""
      connections={null}
      onFilterChange={() => {}}
      onRefresh={() => {}}
      onClearAuthor={() => {}}
      onSelect={() => {}}
      onAuthorHistory={() => {}}
      onLoadMore={() => {}}
    />,
  )
  expect(emptyHtml).toContain('Ainda não há avaliações novas')
})

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

test('03-04 · revisão #102 · troca de filtros ou atualização limpa lista anterior e ignora resposta obsoleta', async () => {
  const state = {
    reviews: [sampleReview({ id: 'old-1', review_text: 'Avaliação antiga' })],
    nextCursor: { received_at: '2026-12-16T20:00:00Z', id: 'old-1' },
    selectedId: 'old-1',
    busy: false,
    loadingMore: false,
    loadError: '',
  }
  const io = {
    setReviews: v => { state.reviews = typeof v === 'function' ? v(state.reviews) : v },
    setNextCursor: v => { state.nextCursor = v },
    setSelectedId: v => { state.selectedId = v },
    setBusy: v => { state.busy = v },
    setLoadingMore: v => { state.loadingMore = v },
    setLoadError: v => { state.loadError = v },
  }
  const requestId = { current: 0 }

  // Enquanto recarrega com busy=true, a tela não exibe avaliações antigas.
  const loadingHtml = renderToStaticMarkup(
    <ReviewsView
      reviews={state.reviews}
      selectedId="old-1"
      filters={DEFAULT_FILTERS}
      nextCursor={null}
      busy
      loadingMore={false}
      loadError=""
      connections={null}
      onFilterChange={() => {}}
      onRefresh={() => {}}
      onClearAuthor={() => {}}
      onSelect={() => {}}
      onAuthorHistory={() => {}}
      onLoadMore={() => {}}
    />,
  )
  expect(loadingHtml).toContain('Carregando avaliações')
  expect(loadingHtml).not.toContain('Avaliação antiga')

  // Em "Carregar mais" (loadingMore=true), os itens já carregados continuam visíveis.
  const loadMoreHtml = renderToStaticMarkup(
    <ReviewsView
      reviews={state.reviews}
      selectedId="old-1"
      filters={DEFAULT_FILTERS}
      nextCursor={state.nextCursor}
      busy={false}
      loadingMore
      loadError=""
      connections={null}
      onFilterChange={() => {}}
      onRefresh={() => {}}
      onClearAuthor={() => {}}
      onSelect={() => {}}
      onAuthorHistory={() => {}}
      onLoadMore={() => {}}
    />,
  )
  expect(loadMoreHtml).toContain('Avaliação antiga')
  expect(loadMoreHtml).toContain('Carregando mais')

  // Troca de filtro limpa imediatamente os itens anteriores e ignora consulta anterior atrasada.
  const req1 = deferred()
  const req2 = deferred()
  const firstRun = runFirstPageLoad(requestId, io, () => req1.promise)
  expect([state.reviews, state.nextCursor, state.selectedId, state.busy]).toEqual([null, null, null, true])

  const secondRun = runFirstPageLoad(requestId, io, () => req2.promise)
  req1.resolve({ reviews: [sampleReview({ id: 'stale-google' })], next_cursor: null })
  expect(await firstRun).toBe(false)
  expect([state.reviews, state.busy]).toEqual([null, true])

  req2.resolve({
    reviews: [sampleReview({ id: 'fb-new', channel: 'facebook', review_text: 'Nova do Facebook' })],
    next_cursor: { received_at: '2026-12-16T21:00:00Z', id: 'fb-new' },
  })
  expect(await secondRun).toBe(true)
  expect(state.reviews.map(r => r.id)).toEqual(['fb-new'])
  expect([state.selectedId, state.busy]).toEqual(['fb-new', false])

  // "Carregar mais" mantém itens da página 1 e anexa página 2.
  const reqMore = deferred()
  const moreRun = runLoadMorePage(requestId, io, () => reqMore.promise)
  expect(state.loadingMore).toBe(true)
  reqMore.resolve({
    reviews: [sampleReview({ id: 'fb-2', channel: 'facebook' })],
    next_cursor: null,
  })
  expect(await moreRun).toBe(true)
  expect(state.reviews.map(r => r.id)).toEqual(['fb-new', 'fb-2'])
  expect([state.nextCursor, state.loadingMore]).toEqual([null, false])

  // Erro numa troca de filtro mantém reviews=null para não mostrar dados antigos.
  const errRun = runFirstPageLoad(requestId, io, () => Promise.reject({ code: '42501' }))
  expect(state.reviews).toBeNull()
  expect(await errRun).toBe(false)
  expect(state.reviews).toBeNull()
  expect(state.loadError).toContain('permissão')
})
