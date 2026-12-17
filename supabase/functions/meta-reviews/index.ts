// D-008/D-009 · Leitor de catálogo local. A autorização abaixo também é sintética.
const simulated = { mode: 'simulated', origin: 'synthetic' } as const
const status = {
  invalid_request: 400, invalid_token: 401, token_expired: 401, insufficient_scope: 403,
  not_found: 404, duplicate_conflict: 409, rate_limited: 429, server_error: 503, timeout: 504,
}
type FailureCode = keyof typeof status
export class MetaContractError extends Error {
  constructor(readonly code: FailureCode = 'invalid_request') { super(code) }
}

type Raw = Record<string, unknown>
const sample = {
  channel: 'facebook', origin: 'synthetic', commerce_id: 'commerce-synthetic-001',
  page_id: 'page-synthetic-001', recommendation: 'positive',
}
const fourth = {
  ...sample, external_id: 'meta-fb-positive-004', author_label: 'Visitante sintetico 4',
  text: 'Ambiente agradavel e atendimento rapido.',
  published_at: '2026-05-13T17:25:00Z', received_at: '2026-05-13T17:30:00Z',
}
export const META_SYNTHETIC_CATALOG: readonly Raw[] = [
  {
    ...sample, external_id: 'meta-fb-positive-001', author_label: 'Cliente sintetico',
    text: 'Recomendo: equipe atenciosa e pedido entregue no prazo.',
    published_at: '2026-05-10T14:30:00Z', received_at: '2026-05-10T14:35:00Z',
  },
  {
    ...sample, external_id: 'meta-fb-negative-002', recommendation: 'negative',
    author_label: 'Visitante sintetico', text: 'Nao recomendo: esperei quarenta minutos além do combinado.',
    published_at: '2026-05-11T15:10:00Z', received_at: '2026-05-11T15:15:00Z',
  },
  { ...sample, external_id: 'meta-fb-no-text-003', received_at: '2026-05-12T16:20:00Z' },
  fourth,
  {
    ...sample, external_id: 'meta-fb-negative-005', recommendation: 'negative',
    text: 'Produto chegou com embalagem danificada.',
    published_at: '2026-05-14T18:35:00Z', received_at: '2026-05-14T18:40:00Z',
  },
  fourth,
  {
    ...sample, external_id: 'meta-fb-before-activation',
    published_at: '2026-05-10T13:59:59.999999Z', received_at: '2026-05-10T14:01:00Z',
  },
]

function optional(value: unknown) {
  if (value == null) return null
  if (typeof value !== 'string') throw new MetaContractError()
  return value.trim() || null
}

function required(value: unknown) {
  const result = optional(value)
  if (!result) throw new MetaContractError()
  return result
}

// UTC de largura fixa permite comparar os seis dígitos do PostgreSQL sem perder microssegundos.
function timestamp(value: unknown) {
  const iso = required(value)
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):\d\d:\d\d(?:\.(\d{1,6}))?(Z|[+-]\d\d:\d\d)$/.exec(iso)
  const parsed = new Date(iso)
  if (!match || !Number.isFinite(parsed.getTime()) ||
      new Date(match[1]).toISOString().slice(0, 10) !== match[1]) throw new MetaContractError()
  return parsed.toISOString().slice(0, 19) + '.' + (match[2] ?? '').padEnd(6, '0') + 'Z'
}

export function normalizeMetaReview(raw: Raw) {
  const recommendation = optional(raw.recommendation)?.toLowerCase() ?? null
  if (raw.channel !== 'facebook' || raw.origin !== 'synthetic' || raw.rating != null ||
      (recommendation !== null && recommendation !== 'positive' && recommendation !== 'negative')) {
    throw new MetaContractError()
  }
  return {
    external_id: required(raw.external_id), channel: 'facebook' as const, origin: simulated.origin,
    commerce_id: required(raw.commerce_id), text: optional(raw.text), rating: null, recommendation,
    author_label: optional(raw.author_label), author_external_id: optional(raw.author_external_id),
    published_at: raw.published_at == null ? null : timestamp(raw.published_at),
    received_at: timestamp(raw.received_at),
  }
}
export type NormalizedMetaReview = ReturnType<typeof normalizeMetaReview>

function compare(a: string, b: string) { return a < b ? -1 : a > b ? 1 : 0 }
type Position = Pick<NormalizedMetaReview, 'received_at' | 'external_id'>
function order(a: Position, b: Position) {
  return compare(a.received_at, b.received_at) || compare(a.external_id, b.external_id)
}

function deduplicate(reviews: NormalizedMetaReview[]) {
  const unique = new Map<string, NormalizedMetaReview>()
  for (const item of reviews) {
    const current = unique.get(item.external_id)
    if (current) {
      const version = compare(item.received_at, current.received_at) ||
        compare(item.published_at ?? '', current.published_at ?? '') ||
        compare(item.text ?? '', current.text ?? '') ||
        compare(item.recommendation ?? '', current.recommendation ?? '')
      if (!version && (current.author_label !== item.author_label ||
          current.author_external_id !== item.author_external_id)) {
        throw new MetaContractError('duplicate_conflict')
      }
      if (version <= 0) continue
    }
    unique.set(item.external_id, item)
  }
  return [...unique.values()].sort(order)
}

function encodeCursor(item: Position) {
  const bytes = new TextEncoder().encode(JSON.stringify([item.received_at, item.external_id]))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decodeCursor(cursor: string): Position {
  try {
    const binary = atob(cursor.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    const pair = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!Array.isArray(pair) || pair.length !== 2) throw new MetaContractError()
    return { received_at: timestamp(pair[0]), external_id: required(pair[1]) }
  } catch {
    throw new MetaContractError()
  }
}

export type MetaReadOptions = {
  connection: {
    commerce_id: string
    external_account_id: string
    connected_at: string
    mode: 'simulated'
    access_token: string
    scopes: string[]
  }
  scenario?: string
  page_size?: number
  since_cursor?: string | null
}

export function fetch_new_reviews(options: MetaReadOptions, catalog = META_SYNTHETIC_CATALOG) {
  const connection = options?.connection
  if (!connection || connection.mode !== 'simulated') throw new MetaContractError()
  const commerce = required(connection.commerce_id)
  const page = required(connection.external_account_id)
  const cutoff = timestamp(connection.connected_at)
  const { access_token, scopes } = connection
  if (access_token === 'expired') throw new MetaContractError('token_expired')
  if (access_token !== 'valid-synthetic-token') throw new MetaContractError('invalid_token')
  if (!Array.isArray(scopes) || !scopes.includes('pages_read_user_content') ||
      scopes.some((scope) => typeof scope !== 'string')) throw new MetaContractError('insufficient_scope')

  const { scenario = 'success', page_size = 2, since_cursor = null } = options
  if (scenario !== 'success') {
    if (typeof scenario !== 'string' || !Object.hasOwn(status, scenario)) throw new MetaContractError()
    throw new MetaContractError(scenario as FailureCode)
  }
  if (!Number.isSafeInteger(page_size) || page_size < 1 || page_size > 100) throw new MetaContractError()
  const position = since_cursor === null ? null : decodeCursor(since_cursor)
  const records = catalog
    .filter((row) => row.commerce_id === commerce && row.page_id === page)
    .map(normalizeMetaReview)
  const reviews = deduplicate(records)
    .filter((item) => (item.published_at ?? item.received_at) > cutoff &&
      (!position || order(item, position) > 0))
    .slice(0, page_size)
  const last = reviews.at(-1)
  return {
    ...simulated, synchronized: true, reviews,
    next_cursor: last ? encodeCursor(last) : since_cursor,
  }
}

// D-008: HTTP is a single fixed demo, never a product connection lookup.
const demo = {
  commerce_id: sample.commerce_id,
  external_account_id: sample.page_id,
  connected_at: '2026-05-10T14:00:00Z',
  mode: 'simulated',
} as const

export async function metaReviewsHandler(request: Request) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  try {
    const body = await request.json()
    const connection = body?.connection
    if (!connection || connection.mode !== demo.mode ||
        Object.keys(body).some(key => !['connection', 'page_size', 'since_cursor'].includes(key)) ||
        Object.keys(connection).some(key => !['mode', 'access_token', 'scopes'].includes(key))) {
      throw new MetaContractError()
    }
    const { access_token, scopes } = connection
    return Response.json(fetch_new_reviews({
      connection: { ...demo, access_token, scopes },
      page_size: body.page_size,
      since_cursor: body.since_cursor,
    }))
  } catch (error) {
    const error_code = error instanceof MetaContractError ? error.code : 'invalid_request'
    return Response.json({ ...simulated, synchronized: false, error_code }, { status: status[error_code] })
  }
}

export default { fetch: metaReviewsHandler }
