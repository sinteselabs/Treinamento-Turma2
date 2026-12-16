export type MetaFailureCode =
  | 'invalid_token'
  | 'expired_token'
  | 'insufficient_scope'
  | 'timeout'
  | 'invalid_request'
  | 'duplicate_conflict'

export type NormalizedMetaReview = {
  external_id: string
  stable_id: string
  channel: 'facebook'
  origin: 'synthetic'
  text: string | null
  rating: null
  recommendation: 'positive' | 'negative' | null
  author_label: string | null
  author_external_id: string | null
  author: {
    label: string | null
    external_id: string | null
  }
  commerce_id: string | null
  published_at: string | null
  received_at: string
}

export type MetaAuthorization = {
  commerce_id: string
  page_id: string
  access_token: string
  scopes: string[]
}

export type MetaReadOptions = {
  authorization?: Partial<MetaAuthorization> | null
  access_token?: string
  commerce_id?: string
  page_id?: string
  scopes?: string[]
  since_cursor?: string | null
  cursor?: string | null
  page_size?: number
  catalog?: readonly Record<string, unknown>[]
  failure?: MetaFailureCode | null
  scenario?: string | null
}

export class MetaContractError extends Error {}

export class MetaInvalidTokenError extends MetaContractError {}
export class MetaExpiredTokenError extends MetaContractError {}
export class MetaInsufficientScopeError extends MetaContractError {}
export class MetaTimeoutError extends MetaContractError {}
export class MetaDuplicateConflictError extends MetaContractError {}

export const META_CONTRACT_VERSION = '1.0'
export const META_SYNTHETIC_CATALOG: readonly Record<string, unknown>[] = [
  {
    external_id: 'meta-fb-positive-001',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Recomendo: equipe atenciosa e pedido entregue no prazo.',
    rating: null,
    recommendation: 'positive',
    author_label: 'Cliente sintetico',
    author_external_id: null,
    published_at: '2026-05-10T14:30:00Z',
    received_at: '2026-05-10T14:35:00Z',
  },
  {
    external_id: 'meta-fb-negative-002',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Nao recomendo: esperei quarenta minutos além do combinado.',
    rating: null,
    recommendation: 'negative',
    author_label: 'Visitante sintetico',
    author_external_id: null,
    published_at: '2026-05-11T15:10:00Z',
    received_at: '2026-05-11T15:15:00Z',
  },
  {
    external_id: 'meta-fb-no-text-003',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: null,
    rating: null,
    recommendation: 'positive',
    author_label: null,
    author_external_id: null,
    published_at: null,
    received_at: '2026-05-12T16:20:00Z',
  },
  {
    external_id: 'meta-fb-positive-004',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Ambiente agradavel e atendimento rapido.',
    rating: null,
    recommendation: 'positive',
    author_label: 'Visitante sintetico 4',
    author_external_id: null,
    published_at: '2026-05-13T17:25:00Z',
    received_at: '2026-05-13T17:30:00Z',
  },
  {
    external_id: 'meta-fb-negative-005',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Produto chegou com embalagem danificada.',
    rating: null,
    recommendation: 'negative',
    author_label: null,
    author_external_id: null,
    published_at: '2026-05-14T18:35:00Z',
    received_at: '2026-05-14T18:40:00Z',
  },
  {
    external_id: 'meta-fb-positive-004',
    channel: 'facebook',
    origin: 'synthetic',
    commerce_id: 'commerce-synthetic-001',
    text: 'Ambiente agradavel e atendimento rapido.',
    rating: null,
    recommendation: 'positive',
    author_label: 'Visitante sintetico 4',
    author_external_id: null,
    published_at: '2026-05-13T17:25:00Z',
    received_at: '2026-05-13T17:30:00Z',
  },
]

function optionalString(raw: Record<string, unknown>, field: string): string | null {
  const value = raw[field]
  if (value == null) return null
  if (typeof value !== 'string') {
    throw new MetaContractError(`${field} must be a string or null`)
  }
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function normalizeTimestamp(value: unknown, field = 'timestamp'): string | null {
  if (value == null) return null
  if (typeof value !== 'string' || !value.trim()) {
    throw new MetaContractError(`${field} must be a valid ISO-8601 timestamp`)
  }
  const iso = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:?\d{2})$/.test(iso)) {
    throw new MetaContractError(`${field} must include a timezone`)
  }
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) {
    throw new MetaContractError(`${field} must be a valid ISO-8601 timestamp`)
  }
  const fraction = iso.match(/\.(\d{1,9})/)?.[1]
  const base = parsed.toISOString().replace(/\.\d{3}Z$/, 'Z')
  if (!fraction) return base
  const micros = fraction.padEnd(6, '0').slice(0, 6)
  if (micros === '000000') return base
  return `${base.slice(0, -1)}.${micros}Z`
}

export function normalizeMetaReview(raw: Record<string, unknown>): NormalizedMetaReview {
  const externalId = raw.external_id ?? raw.external_review_id
  if (typeof externalId !== 'string' || !externalId.trim()) {
    throw new MetaContractError('external_id is required')
  }
  if (raw.channel !== 'facebook') {
    throw new MetaContractError('channel must be facebook')
  }
  if (raw.origin !== 'synthetic') {
    throw new MetaContractError('origin must be synthetic')
  }
  if (raw.rating != null) {
    throw new MetaContractError('facebook reviews do not use rating')
  }
  const recommendation = raw.recommendation == null
    ? null
    : typeof raw.recommendation === 'string'
      ? raw.recommendation.trim().toLowerCase()
      : ''
  if (recommendation !== null && recommendation !== 'positive' && recommendation !== 'negative') {
    throw new MetaContractError('recommendation must be positive or negative')
  }
  const text = optionalString(raw, 'text')
  const authorLabel = optionalString(raw, 'author_label')
  const authorExternalId = optionalString(raw, 'author_external_id')
  const commerceId = optionalString(raw, 'commerce_id')
  const publishedAt = normalizeTimestamp(raw.published_at, 'published_at')
  const receivedAt = normalizeTimestamp(raw.received_at, 'received_at')
  if (!receivedAt) throw new MetaContractError('received_at is required')

  const stableId = externalId.trim()
  return {
    external_id: stableId,
    stable_id: stableId,
    channel: 'facebook',
    origin: 'synthetic',
    text,
    rating: null,
    recommendation,
    author_label: authorLabel,
    author_external_id: authorExternalId,
    author: { label: authorLabel, external_id: authorExternalId },
    commerce_id: commerceId,
    published_at: publishedAt,
    received_at: receivedAt,
  }
}

export const normalizeRecommendation = normalizeMetaReview
export const normalizeReview = normalizeMetaReview

function reviewVersion(review: NormalizedMetaReview): [number, boolean, number, string, string] {
  const published = review.published_at ? Date.parse(review.published_at) : Number.NEGATIVE_INFINITY
  return [
    Date.parse(review.received_at),
    review.published_at != null,
    published,
    review.text ?? '',
    review.recommendation ?? '',
  ]
}

export function deduplicateMetaReviews(
  reviews: readonly NormalizedMetaReview[],
): NormalizedMetaReview[] {
  const unique = new Map<string, NormalizedMetaReview>()
  for (const review of reviews) {
    const key = [review.channel, review.external_id, review.origin, review.commerce_id ?? ''].join('\u0000')
    const current = unique.get(key)
    if (!current) {
      unique.set(key, review)
      continue
    }
    const newVersion = reviewVersion(review)
    const currentVersion = reviewVersion(current)
    const sameAuthor =
      review.author_label === current.author_label &&
      review.author_external_id === current.author_external_id
    if (newVersion.join('\u0001') === currentVersion.join('\u0001')) {
      if (!sameAuthor) {
        throw new MetaDuplicateConflictError('duplicate review has conflicting author data')
      }
      continue
    }
    if (newVersion[0] > currentVersion[0] ||
        (newVersion[0] === currentVersion[0] && newVersion.join('\u0001') > currentVersion.join('\u0001'))) {
      if (!sameAuthor) {
        throw new MetaDuplicateConflictError('duplicate review has conflicting author data')
      }
      unique.set(key, review)
    }
  }
  return [...unique.values()].sort((a, b) =>
    a.received_at.localeCompare(b.received_at) ||
    a.external_id.localeCompare(b.external_id))
}

export const deduplicateRecommendations = deduplicateMetaReviews
export const deduplicateReviews = deduplicateMetaReviews

export function encodeMetaCursor(review: NormalizedMetaReview): string {
  const json = JSON.stringify([review.received_at, review.external_id])
  return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function decodeMetaCursor(cursor: string): [number, string] {
  try {
    const padded = cursor.replace(/-/g, '+').replace(/_/g, '/') +
      '='.repeat((4 - cursor.length % 4) % 4)
    const parsed = JSON.parse(atob(padded)) as unknown
    if (!Array.isArray(parsed) || parsed.length !== 2 ||
        typeof parsed[0] !== 'string' || typeof parsed[1] !== 'string') {
      throw new Error()
    }
    const normalized = normalizeTimestamp(parsed[0], 'since_cursor')
    if (!normalized) throw new Error()
    return [Date.parse(normalized), parsed[1]]
  } catch {
    throw new MetaContractError('since_cursor must be a valid Meta cursor')
  }
}

function validateAuthorization(
  authorization: Partial<MetaAuthorization> | null | undefined,
  requiredScope: string,
): MetaAuthorization {
  if (!authorization ||
      typeof authorization.commerce_id !== 'string' || !authorization.commerce_id.trim() ||
      typeof authorization.page_id !== 'string' || !authorization.page_id.trim()) {
    throw new MetaContractError('Meta authorization requires commerce_id and page_id')
  }
  if (typeof authorization.access_token !== 'string' ||
      !authorization.access_token.trim()) {
    throw new MetaInvalidTokenError('Meta authorization is invalid')
  }
  const scopes = authorization.scopes
  if (!Array.isArray(scopes) || scopes.some((scope) => typeof scope !== 'string')) {
    throw new MetaContractError('Meta authorization scopes must be strings')
  }
  const token = authorization.access_token.trim()
  if (token === 'timeout') throw new MetaTimeoutError('Meta authorization check timed out')
  if (token === 'expired') throw new MetaExpiredTokenError('Meta authorization has expired')
  if (token === 'invalid') throw new MetaInvalidTokenError('Meta authorization is invalid')
  if (!scopes.includes(requiredScope)) {
    throw new MetaInsufficientScopeError(`Meta authorization lacks ${requiredScope}`)
  }
  return {
    commerce_id: authorization.commerce_id.trim(),
    page_id: authorization.page_id.trim(),
    access_token: token,
    scopes,
  }
}

export type MetaReadResult = {
  reviews: NormalizedMetaReview[]
  next_cursor: string | null
  origin: 'synthetic'
  synchronized: true
}

export function readSyntheticMetaReviews(options: MetaReadOptions = {}): MetaReadResult {
  const failure = options.failure ?? options.scenario ?? null
  if (failure === 'timeout') {
    throw new MetaTimeoutError('Meta review read timed out')
  }
  if (failure === 'invalid_token') {
    throw new MetaInvalidTokenError('Meta authorization is invalid')
  }
  if (failure === 'expired_token') {
    throw new MetaExpiredTokenError('Meta authorization has expired')
  }
  if (failure === 'insufficient_scope') {
    throw new MetaInsufficientScopeError('Meta authorization lacks pages_read_user_content')
  }

  const authorizationInput = options.authorization ?? {
    commerce_id: options.commerce_id,
    page_id: options.page_id,
    access_token: options.access_token,
    scopes: options.scopes,
  }
  const authorization = validateAuthorization(
    authorizationInput,
    'pages_read_user_content',
  )

  const pageSize = options.page_size ?? 2
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new MetaContractError('page_size must be positive')
  }

  const source = options.catalog ?? META_SYNTHETIC_CATALOG
  const normalized: NormalizedMetaReview[] = []
  for (const raw of source) {
    const review = normalizeMetaReview(raw)
    if (review.commerce_id !== authorization.commerce_id) continue
    normalized.push(review)
  }
  const ordered = deduplicateMetaReviews(normalized)

  const cursorValue = options.since_cursor ?? options.cursor ?? null
  let cursorKey: [number, string] | null = null
  if (cursorValue != null) {
    if (typeof cursorValue !== 'string') {
      throw new MetaContractError('since_cursor must be a string or null')
    }
    cursorKey = decodeMetaCursor(cursorValue)
  }

  const candidates = cursorKey == null
    ? ordered
    : ordered.filter((review) => {
      const key: [number, string] = [Date.parse(review.received_at), review.external_id]
      return key[0] > cursorKey[0] ||
        (key[0] === cursorKey[0] && key[1] > cursorKey[1])
    })
  const page = candidates.slice(0, pageSize)
  const nextCursor = page.length
    ? encodeMetaCursor(page[page.length - 1])
    : cursorValue

  return {
    reviews: page,
    next_cursor: nextCursor,
    origin: 'synthetic',
    synchronized: true,
  }
}

export const fetch_new_reviews = readSyntheticMetaReviews
export const fetchNewReviews = readSyntheticMetaReviews

function failureResponse(code: MetaFailureCode, message: string): Response {
  const status = code === 'timeout'
    ? 504
    : code === 'invalid_request'
      ? 400
      : code === 'insufficient_scope'
        ? 403
        : code === 'duplicate_conflict'
          ? 409
          : 401
  return Response.json({
    ok: false,
    contract_version: META_CONTRACT_VERSION,
    origin: 'synthetic',
    synchronized: false,
    error: { code, message },
  }, { status })
}

export async function metaReviewsHandler(request: Request): Promise<Response> {
  if (request.method === 'GET') {
    const url = new URL(request.url)
    const pageSize = url.searchParams.has('page_size')
      ? Number(url.searchParams.get('page_size'))
      : 2
    const failure = url.searchParams.get('scenario') ??
      url.searchParams.get('failure')
    return executeRead({
      access_token: url.searchParams.get('access_token') ?? 'valid-synthetic-token',
      commerce_id: url.searchParams.get('commerce_id') ?? 'commerce-synthetic-001',
      page_id: url.searchParams.get('page_id') ?? 'page-synthetic-001',
      scopes: (url.searchParams.get('scopes') ?? 'pages_read_user_content').split(','),
      since_cursor: url.searchParams.get('since_cursor'),
      page_size: pageSize,
      failure: failure as MetaFailureCode | null,
    })
  }

  if (request.method !== 'POST') {
    return new Response(null, {
      status: 405,
      headers: { Allow: 'GET, POST' },
    })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json() as Record<string, unknown>
  } catch {
    return failureResponse('invalid_request', 'Request body must be valid JSON')
  }

  const rawAuthorization = body.authorization
  const authorization = rawAuthorization != null &&
    typeof rawAuthorization === 'object' && !Array.isArray(rawAuthorization)
    ? rawAuthorization as Partial<MetaAuthorization>
    : {
      commerce_id: body.commerce_id,
      page_id: body.page_id,
      access_token: body.access_token,
      scopes: body.scopes,
    } as Partial<MetaAuthorization>

  if (!authorization.commerce_id) authorization.commerce_id = 'commerce-synthetic-001'
  if (!authorization.page_id) authorization.page_id = 'page-synthetic-001'
  if (!authorization.scopes) authorization.scopes = ['pages_read_user_content']

  return executeRead({
    authorization,
    since_cursor: typeof body.since_cursor === 'string' ? body.since_cursor : null,
    page_size: typeof body.page_size === 'number' ? body.page_size : 2,
    failure: (body.failure ?? body.scenario) as MetaFailureCode | null,
  })
}

function executeRead(options: MetaReadOptions): Response {
  try {
    const result = readSyntheticMetaReviews(options)
    return Response.json({
      ok: true,
      contract_version: META_CONTRACT_VERSION,
      ...result,
      last_synced_at: '2026-05-14T18:40:00Z',
      missing_data: {
        text: result.reviews.filter((review) => review.text == null).length,
        author: result.reviews.filter((review) => review.author_label == null).length,
        published_at: result.reviews.filter((review) => review.published_at == null).length,
      },
    })
  } catch (error) {
    if (error instanceof MetaInvalidTokenError) {
      return failureResponse('invalid_token', 'Meta authorization is invalid')
    }
    if (error instanceof MetaExpiredTokenError) {
      return failureResponse('expired_token', 'Meta authorization has expired')
    }
    if (error instanceof MetaInsufficientScopeError) {
      return failureResponse('insufficient_scope', 'Meta authorization lacks required scope')
    }
    if (error instanceof MetaTimeoutError) {
      return failureResponse('timeout', 'Meta review read timed out')
    }
    if (error instanceof MetaDuplicateConflictError) {
      return failureResponse('duplicate_conflict', 'Duplicate review has conflicting author data')
    }
    if (error instanceof MetaContractError) {
      return failureResponse('invalid_request', error.message)
    }
    return failureResponse('invalid_request', 'The synthetic Meta read could not be completed')
  }
}

export default {
  fetch(request: Request): Response | Promise<Response> {
    return metaReviewsHandler(request)
  },
}
