import type { SupabaseClient } from '@supabase/supabase-js'

// 03-05 · FR-07 / FR-08 / FR-10 / UC-04 / D-008 / D-009 / D-011 / T-011 / T-012:
// Manual create, edit, delete, simulated publish and reconcile over 03-08 contracts.
export type ResponseStatus =
  | 'pending'
  | 'generating'
  | 'validating'
  | 'ready'
  | 'publishing'
  | 'published'
  | 'temporary_failure'
  | 'blocked'
  | 'uncertain_result'
  | 'rejected'
  | 'deleted'

export type ResponseOrigin = 'ai' | 'human' | 'ai_edited'

export type ReviewResponse = {
  id: string
  commerce_id: string
  review_id: string
  channel: 'google' | 'facebook'
  body: string | null
  origin: ResponseOrigin
  status: ResponseStatus
  version: number
  external_reply_id: string | null
  last_error_code: string | null
  published_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export const RESPONSE_STATUS_LABEL: Record<ResponseStatus, string> = {
  pending: 'Aguardando',
  generating: 'Gerando',
  validating: 'Validando',
  ready: 'Pronta para publicar',
  publishing: 'Publicando…',
  published: 'Confirmada (modo simulado)',
  temporary_failure: 'Falha temporária',
  blocked: 'Bloqueada',
  uncertain_result: 'Publicação ainda não confirmada',
  rejected: 'Rejeitada',
  deleted: 'Apagada',
}

export const RESPONSE_ORIGIN_LABEL: Record<ResponseOrigin, string> = {
  human: 'Resposta manual',
  ai: 'Gerada por IA',
  ai_edited: 'IA editada',
}

const EDITABLE_STATUSES: ReadonlySet<ResponseStatus> = new Set([
  'pending', 'ready', 'blocked', 'temporary_failure',
])

export const canEditOrDeleteState = (status: ResponseStatus): boolean =>
  EDITABLE_STATUSES.has(status)

export const canReconcileResponse = (response: ReviewResponse): boolean =>
  (response.origin === 'human' || response.origin === 'ai_edited') &&
  (response.status === 'uncertain_result' || response.status === 'publishing')

export function validateResponseBody(
  raw: string,
): { ok: true; value: string } | { ok: false; message: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, message: 'Escreva o texto da resposta antes de salvar.' }
  const bytes = new TextEncoder().encode(trimmed).length
  if (bytes > 4096) {
    return { ok: false, message: 'A resposta deve ter no máximo 4096 bytes.' }
  }
  return { ok: true, value: trimmed }
}

export async function loadResponsesForReviews(
  client: SupabaseClient,
  commerceId: string,
  reviewIds: string[],
): Promise<Record<string, ReviewResponse>> {
  if (reviewIds.length === 0) return {}
  const { data, error } = await client
    .from('responses')
    .select(
      'id, commerce_id, review_id, channel, body, origin, status, version, ' +
      'external_reply_id, last_error_code, published_at, deleted_at, created_at, updated_at',
    )
    .eq('commerce_id', commerceId)
    .in('review_id', reviewIds)
    .order('created_at', { ascending: false })
  if (error) throw error
  const map: Record<string, ReviewResponse> = {}
  for (const row of ((data ?? []) as unknown as ReviewResponse[])) {
    const existing = map[row.review_id]
    // Prefer an active (non-deleted) response over an older deleted row.
    if (!existing || (existing.status === 'deleted' && row.status !== 'deleted')) {
      map[row.review_id] = row
    }
  }
  return map
}

export type ResponsesLoadResult =
  | { ok: true; byReview: Record<string, ReviewResponse>; knownIds: ReadonlySet<string> }
  | { ok: false; error: string }

// Never convert a response-read failure into an empty map: callers must block
// "Salvar resposta" until the server confirms whether a response already exists (PR #103 review).
export async function syncPageResponses(
  client: SupabaseClient,
  commerceId: string,
  reviewIds: string[],
): Promise<ResponsesLoadResult> {
  try {
    const byReview = await loadResponsesForReviews(client, commerceId, reviewIds)
    return { ok: true, byReview, knownIds: new Set(reviewIds) }
  } catch (error) {
    const err = (typeof error === 'object' && error !== null ? error : {}) as { code?: string }
    return { ok: false, error: responseErrorMessage(err) }
  }
}

export const createResponseArgs = (commerceId: string, reviewId: string, body: string) => ({
  p_commerce_id: commerceId,
  p_review_id: reviewId,
  p_body: body.trim(),
})

export const editResponseArgs = (
  commerceId: string,
  responseId: string,
  expectedVersion: number,
  body: string,
) => ({
  p_commerce_id: commerceId,
  p_response_id: responseId,
  p_expected_version: expectedVersion,
  p_body: body.trim(),
})

export const deleteResponseArgs = (
  commerceId: string,
  responseId: string,
  expectedVersion: number,
) => ({
  p_commerce_id: commerceId,
  p_response_id: responseId,
  p_expected_version: expectedVersion,
})

export async function createManualResponse(
  client: SupabaseClient,
  commerceId: string,
  reviewId: string,
  body: string,
  assisted = false,
): Promise<ReviewResponse> {
  const { data, error } = await client.rpc(
    assisted ? 'create_assisted_response' : 'create_response',
    createResponseArgs(commerceId, reviewId, body),
  )
  if (error) throw error
  return data as ReviewResponse
}

export async function editManualResponse(
  client: SupabaseClient,
  commerceId: string,
  responseId: string,
  expectedVersion: number,
  body: string,
): Promise<ReviewResponse> {
  const { data, error } = await client.rpc(
    'edit_response',
    editResponseArgs(commerceId, responseId, expectedVersion, body),
  )
  if (error) throw error
  return data as ReviewResponse
}

export async function deleteManualResponse(
  client: SupabaseClient,
  commerceId: string,
  responseId: string,
  expectedVersion: number,
): Promise<ReviewResponse> {
  const { data, error } = await client.rpc(
    'delete_response',
    deleteResponseArgs(commerceId, responseId, expectedVersion),
  )
  if (error) throw error
  return data as ReviewResponse
}

export type PublishResult = {
  response_id: string
  version: number
  status: ResponseStatus
  mode: 'simulated' | 'real'
  externally_published: boolean
}

type EdgeErrorPayload = { error_code?: string; code?: string; recovery_action?: string }

async function parseEdgeError(error: unknown): Promise<EdgeErrorPayload> {
  if (typeof error !== 'object' || error === null) return {}
  const candidate = error as EdgeErrorPayload & { context?: { json?: () => Promise<EdgeErrorPayload> } }
  if (typeof candidate.context?.json === 'function') {
    try {
      return await candidate.context.json()
    } catch {
      return {}
    }
  }
  return candidate
}

export async function invokeResponseAction(
  client: SupabaseClient,
  payload:
    | { action: 'publish'; commerce_id: string; response_id: string; expected_version: number }
    | { action: 'reconcile'; commerce_id: string; response_id: string },
): Promise<PublishResult> {
  const { data, error } = await client.functions.invoke('response-actions', { body: payload })
  if (error) {
    throw await parseEdgeError(error)
  }
  return data as PublishResult
}

export function publishOutcomeMessage(result: PublishResult): string {
  if (result.status === 'published') {
    return result.externally_published
      ? 'Resposta publicada no canal.'
      : 'Publicação confirmada no modo simulado (nada foi enviado ao Google ou ao Facebook).'
  }
  if (result.status === 'uncertain_result') {
    return 'Publicação ainda não confirmada pelo canal. Consulte a confirmação antes de tentar novamente.'
  }
  return 'Falha antes do envio ao canal. Você pode editar ou tentar publicar novamente.'
}

export function responseErrorMessage(
  error: { code?: string; error_code?: string; recovery_action?: string } | null,
): string {
  if (!error) return ''
  const code = error.error_code ?? error.code
  if (code === '42501') return 'Você não tem permissão para esta ação.'
  if (code === '40001') {
    return 'Esta resposta foi alterada por outra pessoa. Recarregue antes de tentar novamente.'
  }
  if (code === '22023') return 'O texto da resposta deve ter entre 1 e 4096 bytes.'
  if (code === '0A000') {
    return 'Operação indisponível para o estado ou canal atual.'
  }
  if (code === '55000') {
    return 'A resposta não está pronta para esta ação ou ainda está em andamento.'
  }
  if (code === '23505') {
    return 'Já existe uma publicação confirmada ou em andamento para esta avaliação.'
  }
  if (code === 'P0002') return 'Registro não encontrado.'
  if (code === '28000' || code === 'authentication_required') {
    return 'Sua sessão expirou. Entre novamente.'
  }
  if (
    code === 'reservation_unavailable' ||
    code === 'confirmation_unavailable' ||
    error.recovery_action === 'reconcile'
  ) {
    return 'Não foi possível confirmar o resultado com o canal. Use "Consultar confirmação" antes de tentar de novo.'
  }
  return 'Não foi possível concluir a operação. Tente novamente.'
}

export const isResponseConflict = (
  error: { code?: string; error_code?: string } | null,
): boolean => (error?.error_code ?? error?.code) === '40001'

export type ResponseActionIO = {
  setBusy: (busy: boolean) => void
  setMessage: (message: string) => void
  setConflict: (conflict: boolean) => void
  onResponse: (updated: ReviewResponse) => void
  reload: () => Promise<void>
}

export async function runResponseMutation(
  lock: { current: boolean },
  io: ResponseActionIO,
  call: () => Promise<ReviewResponse>,
  doneMessage: string,
): Promise<boolean> {
  if (lock.current) return false
  lock.current = true
  io.setBusy(true)
  io.setConflict(false)
  io.setMessage('Salvando…')
  try {
    const updated = await call()
    io.onResponse(updated)
    io.setMessage(doneMessage)
    return true
  } catch (error) {
    const err = (typeof error === 'object' && error !== null ? error : {}) as {
      code?: string
      error_code?: string
      recovery_action?: string
    }
    if (isResponseConflict(err)) io.setConflict(true)
    io.setMessage(responseErrorMessage(err))
    return false
  } finally {
    lock.current = false
    io.setBusy(false)
  }
}

export async function runPublishOrReconcile(
  lock: { current: boolean },
  io: Omit<ResponseActionIO, 'onResponse'>,
  call: () => Promise<PublishResult>,
): Promise<boolean> {
  if (lock.current) return false
  lock.current = true
  io.setBusy(true)
  io.setConflict(false)
  io.setMessage('Consultando canal…')
  try {
    const result = await call()
    io.setMessage(publishOutcomeMessage(result))
    try {
      await io.reload()
    } catch {
      io.setMessage(`${publishOutcomeMessage(result)} (Recarregue para atualizar a lista.)`)
    }
    return result.status === 'published'
  } catch (error) {
    const err = (typeof error === 'object' && error !== null ? error : {}) as {
      code?: string
      error_code?: string
      recovery_action?: string
    }
    if (isResponseConflict(err)) io.setConflict(true)
    io.setMessage(responseErrorMessage(err))
    try {
      await io.reload()
    } catch { /* keep message */ }
    return false
  } finally {
    lock.current = false
    io.setBusy(false)
  }
}
