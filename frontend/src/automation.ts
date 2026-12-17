import type { SupabaseClient } from '@supabase/supabase-js'

// 03-06 · FR-11 / FR-13 / UC-03 / D-010 / D-011: automation configuration over
// the 03-09 contract (automation_configs read under RLS + save_automation_config RPC).
export const RATINGS = [1, 2, 3, 4, 5] as const
export type Rating = typeof RATINGS[number]

export const RECOMMENDATION_TYPES = ['positive', 'negative'] as const
export type RecommendationType = typeof RECOMMENDATION_TYPES[number]

export const RECOMMENDATION_LABEL: Record<RecommendationType, string> = {
  positive: 'Recomendações positivas',
  negative: 'Recomendações negativas',
}

export const SUGGESTED_TONES = ['cordial', 'profissional', 'formal', 'descontraído', 'acolhedor', 'objetivo'] as const

export type SelectionCriteria = {
  ratings: Rating[]
  recommendation_types: RecommendationType[]
  include_without_text: boolean
}

export type AutomationDraft = {
  assisted?: boolean
  enabled: boolean
  selection_criteria: SelectionCriteria
  default_tone: string
}

export type ConfigStatus = 'ok' | 'unconfigured' | 'invalid'

export type AutomationConfig = AutomationDraft & {
  config_version: number
  updated_at: string | null
  config_status: ConfigStatus
}

const CRITERIA_KEYS = ['ratings', 'recommendation_types', 'include_without_text']
// Matches save_automation_config in 20261216230900_automation_config.sql.
const TONE_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿ -]{1,30}$/
const TONE_ERROR = 'O tom padrão deve ter até 30 caracteres (letras, espaços e hífens).'

export const emptyCriteria = (): SelectionCriteria => ({
  ratings: [],
  recommendation_types: [],
  include_without_text: false,
})

export const toggleListItem = <T,>(list: T[], item: T, checked: boolean): T[] =>
  checked ? (list.includes(item) ? list : [...list, item]) : list.filter(entry => entry !== item)

export const updateRating = (draft: AutomationDraft, rating: Rating, checked: boolean): AutomationDraft => ({
  ...draft,
  selection_criteria: {
    ...draft.selection_criteria,
    ratings: toggleListItem(draft.selection_criteria.ratings, rating, checked),
  },
})

export const updateRecommendation = (
  draft: AutomationDraft,
  type: RecommendationType,
  checked: boolean,
): AutomationDraft => ({
  ...draft,
  selection_criteria: {
    ...draft.selection_criteria,
    recommendation_types: toggleListItem(draft.selection_criteria.recommendation_types, type, checked),
  },
})

// The initial DB row starts with `{}` (unconfigured); malformed values are marked invalid.
export function normalizeCriteria(value: unknown): { criteria: SelectionCriteria; status: ConfigStatus } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { criteria: emptyCriteria(), status: 'invalid' }
  }
  const raw = value as Record<string, unknown>
  const keys = Object.keys(raw)
  if (keys.length === 0) return { criteria: emptyCriteria(), status: 'unconfigured' }
  if (keys.some(key => !CRITERIA_KEYS.includes(key))) {
    return { criteria: emptyCriteria(), status: 'invalid' }
  }
  const { ratings, recommendation_types, include_without_text } = raw
  if (
    !Array.isArray(ratings) ||
    !ratings.every((r): r is Rating => typeof r === 'number' && (RATINGS as readonly number[]).includes(r))
  ) {
    return { criteria: emptyCriteria(), status: 'invalid' }
  }
  if (
    !Array.isArray(recommendation_types) ||
    !recommendation_types.every(
      (t): t is RecommendationType => t === 'positive' || t === 'negative',
    )
  ) {
    return { criteria: emptyCriteria(), status: 'invalid' }
  }
  if (typeof include_without_text !== 'boolean') {
    return { criteria: emptyCriteria(), status: 'invalid' }
  }
  return {
    criteria: {
      ratings: [...new Set(ratings)].sort((a, b) => a - b) as Rating[],
      recommendation_types: RECOMMENDATION_TYPES.filter(t => recommendation_types.includes(t)),
      include_without_text,
    },
    status: 'ok',
  }
}

// Normalize to NFC so pasted decomposed accents (NFD) pass the Latin regex here and in SQL.
export function validateTone(tone: string): { ok: true; value: string | null } | { ok: false; message: string } {
  const normalized = tone.normalize('NFC').trim()
  if (!normalized) return { ok: true, value: null }
  if (!TONE_PATTERN.test(normalized)) return { ok: false, message: TONE_ERROR }
  return { ok: true, value: normalized }
}

export function hasAnySelection(criteria: SelectionCriteria): boolean {
  return criteria.ratings.length > 0 || criteria.recommendation_types.length > 0
}

type ConfigRow = {
  assisted?: boolean
  enabled: boolean
  selection_criteria_json: unknown
  default_tone: string | null
  config_version: number
  updated_at: string | null
}

export async function loadAutomationConfig(
  client: SupabaseClient,
  commerceId: string,
): Promise<AutomationConfig> {
  const { data, error } = await client
    .from('automation_configs')
    .select('enabled, assisted, selection_criteria_json, default_tone, config_version, updated_at')
    .eq('commerce_id', commerceId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw { code: 'P0002' }
  const row = data as ConfigRow
  const { criteria, status } = normalizeCriteria(row.selection_criteria_json)
  return {
    assisted: row.assisted === true,
    enabled: row.enabled === true,
    selection_criteria: criteria,
    default_tone: row.default_tone ?? '',
    config_version: row.config_version,
    updated_at: row.updated_at ?? null,
    config_status: status,
  }
}

export function saveConfigArgs(
  commerceId: string,
  expectedVersion: number,
  draft: AutomationDraft,
) {
  const normalizedTone = draft.default_tone.normalize('NFC').trim()
  return {
    p_commerce_id: commerceId,
    p_expected_version: expectedVersion,
    p_enabled: draft.enabled,
    p_selection_criteria: {
      ratings: [...draft.selection_criteria.ratings].sort((a, b) => a - b),
      recommendation_types: RECOMMENDATION_TYPES.filter(t =>
        draft.selection_criteria.recommendation_types.includes(t)),
      include_without_text: draft.selection_criteria.include_without_text,
    },
    p_default_tone: normalizedTone || null,
  }
}

export async function saveAutomationConfig(
  client: SupabaseClient,
  commerceId: string,
  expectedVersion: number,
  draft: AutomationDraft,
): Promise<number> {
  const { data, error } = await client.rpc(
    'save_reply_preferences',
    { ...saveConfigArgs(commerceId, expectedVersion, draft), p_assisted: Boolean(draft.assisted && !draft.enabled) },
  )
  if (error) throw error
  return data as number
}

export const isVersionConflict = (error: { code?: string } | null): boolean =>
  error?.code === '40001'

export const isToneError = (error: { code?: string; message?: string } | null): boolean =>
  error?.code === '22023' && Boolean(error.message?.includes('tone'))

export function automationErrorMessage(
  error: { code?: string; message?: string } | null,
  action: 'load' | 'save' = 'save',
): string {
  if (!error) return ''
  if (error.code === '42501') return 'Você não tem permissão para configurar a automação.'
  if (error.code === '40001') {
    return 'Outra pessoa alterou a configuração. Carregue a versão atual antes de salvar de novo.'
  }
  if (error.code === 'P0002') return 'Configuração da automação não encontrada para este comércio.'
  if (error.code === '28000') return 'Sua sessão expirou. Entre novamente.'
  if (error.code === '22023') {
    return isToneError(error) ? TONE_ERROR : 'Confira os critérios de seleção informados.'
  }
  return action === 'load'
    ? 'Não foi possível carregar a configuração da automação. Tente novamente.'
    : 'Não foi possível salvar a configuração. Tente novamente.'
}

export type SaveIO = {
  setBusy: (busy: boolean) => void
  setMessage: (message: string) => void
  setToneError: (invalid: boolean) => void
  setConflict: (conflict: boolean) => void
  setReloadFailed: (failed: boolean) => void
  onSaved: (version: number) => void
  reload: () => Promise<AutomationConfig>
  onReloaded: (config: AutomationConfig) => void
  onToneError?: () => void
  onConflict?: () => void
}

const commerceLocks = new Map<string, { current: boolean }>()

export function getAutomationLock(commerceId: string): { current: boolean } {
  let lock = commerceLocks.get(commerceId)
  if (!lock) {
    lock = { current: false }
    commerceLocks.set(commerceId, lock)
  }
  return lock
}

// One save at a time: lock holds through RPC and confirmation reload.
// A 40001 version conflict keeps the user's draft intact and surfaces reload instead of overwriting.
export async function runSaveAutomation(
  lock: { current: boolean },
  io: SaveIO,
  draft: AutomationDraft,
  saveCall: () => Promise<number>,
): Promise<boolean> {
  if (lock.current) return false
  const toneCheck = validateTone(draft.default_tone)
  if (!toneCheck.ok) {
    io.setToneError(true)
    io.setMessage(toneCheck.message)
    io.onToneError?.()
    return false
  }
  lock.current = true
  io.setBusy(true)
  io.setToneError(false)
  io.setConflict(false)
  io.setMessage('Salvando…')
  try {
    let nextVersion: number
    try {
      nextVersion = await saveCall()
    } catch (error) {
      const err = (typeof error === 'object' && error !== null ? error : {}) as {
        code?: string
        message?: string
      }
      if (isVersionConflict(err)) {
        io.setConflict(true)
        io.onConflict?.()
      }
      if (isToneError(err)) {
        io.setToneError(true)
        io.onToneError?.()
      }
      io.setMessage(automationErrorMessage(err))
      return false
    }

    io.onSaved(nextVersion)
    io.setMessage(
      draft.enabled
        ? 'Respostas automáticas ativadas e configuração salva.'
        : draft.assisted ? 'Configuração salva. As sugestões estão disponíveis nas avaliações simuladas.' : 'Configuração salva com automação desativada.',
    )
    try {
      const latest = await io.reload()
      io.setReloadFailed(false)
      io.onReloaded(latest)
    } catch {
      io.setReloadFailed(true)
    }
    return true
  } finally {
    lock.current = false
    io.setBusy(false)
  }
}

// Shared lock with runSaveAutomation so clicking "Carregar configuração atual" blocks editing/saving until reload finishes.
export async function runReloadAutomation(
  lock: { current: boolean },
  io: Pick<SaveIO, 'setBusy' | 'setMessage' | 'setToneError' | 'setConflict' | 'setReloadFailed' | 'reload' | 'onReloaded'>,
): Promise<boolean> {
  if (lock.current) return false
  lock.current = true
  io.setBusy(true)
  io.setToneError(false)
  io.setMessage('Carregando configuração atual…')
  try {
    const latest = await io.reload()
    io.setConflict(false)
    io.setReloadFailed(false)
    io.onReloaded(latest)
    io.setMessage('Configuração atual carregada.')
    return true
  } catch (error) {
    const err = (typeof error === 'object' && error !== null ? error : {}) as {
      code?: string
      message?: string
    }
    io.setMessage(automationErrorMessage(err, 'load'))
    return false
  } finally {
    lock.current = false
    io.setBusy(false)
  }
}

export function submitAutomationConfig(
  lock: { current: boolean },
  client: SupabaseClient,
  commerceId: string,
  expectedVersion: number,
  draft: AutomationDraft,
  io: SaveIO,
) {
  return runSaveAutomation(
    lock,
    io,
    draft,
    () => saveAutomationConfig(client, commerceId, expectedVersion, draft),
  )
}
