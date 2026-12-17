import { useCallback, useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './automation.css'
import {
  RATINGS, RECOMMENDATION_LABEL, RECOMMENDATION_TYPES, SUGGESTED_TONES,
  automationErrorMessage, getAutomationLock, hasAnySelection, loadAutomationConfig,
  runReloadAutomation, submitAutomationConfig, updateRating, updateRecommendation,
  type AutomationConfig, type AutomationDraft, type ConfigStatus,
} from './automation'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

const STATUS_NOTE: Record<Exclude<ConfigStatus, 'ok'>, string> = {
  unconfigured: 'Ainda não configurada — nenhuma avaliação entra até salvar',
  invalid: 'Critérios inválidos no servidor — revise e salve novamente',
}

export function AutomationForm({
  draft,
  version,
  configStatus,
  updatedAt,
  busy,
  toneError,
  conflict,
  reloadFailed,
  message,
  toneRef,
  reloadRef,
  onChange,
  onSave,
  onReload,
}: {
  draft: AutomationDraft
  version: number
  configStatus: ConfigStatus
  updatedAt: string | null
  busy: boolean
  toneError: boolean
  conflict: boolean
  reloadFailed: boolean
  message: string
  toneRef?: RefObject<HTMLInputElement>
  reloadRef?: RefObject<HTMLButtonElement>
  onChange: (next: AutomationDraft) => void
  onSave: () => void
  onReload: () => void
}) {
  const criteria = draft.selection_criteria
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!busy) onSave()
  }

  return (
    <form className="automation-form" onSubmit={handleSubmit} aria-labelledby="pagina-titulo">
      <p>
        Versão {version}
        {configStatus !== 'ok' && ` · ${STATUS_NOTE[configStatus]}`}
        {configStatus === 'ok' && updatedAt && ` · Atualizada em ${DATE.format(new Date(updatedAt))}`}
      </p>

      <label className="automation-toggle">
        <input
          type="checkbox"
          checked={draft.enabled}
          aria-disabled={busy}
          onChange={event => {
            if (!busy) onChange({ ...draft, enabled: event.target.checked })
          }}
        />
        Ativar respostas automáticas
      </label>

      <fieldset aria-busy={busy}>
        <legend>Notas do Google que entram na automação</legend>
        <div className="automation-options">
          {RATINGS.map(rating => (
            <label key={rating}>
              <input
                type="checkbox"
                checked={criteria.ratings.includes(rating)}
                aria-disabled={busy}
                onChange={event => {
                  if (!busy) onChange(updateRating(draft, rating, event.target.checked))
                }}
              />
              {rating} {rating === 1 ? 'estrela' : 'estrelas'}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset aria-busy={busy}>
        <legend>Recomendações do Facebook que entram na automação</legend>
        <div className="automation-options">
          {RECOMMENDATION_TYPES.map(type => (
            <label key={type}>
              <input
                type="checkbox"
                checked={criteria.recommendation_types.includes(type)}
                aria-disabled={busy}
                onChange={event => {
                  if (!busy) onChange(updateRecommendation(draft, type, event.target.checked))
                }}
              />
              {RECOMMENDATION_LABEL[type]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="automation-toggle">
        <input
          type="checkbox"
          checked={criteria.include_without_text}
          aria-disabled={busy}
          onChange={event => {
            if (!busy) {
              onChange({
                ...draft,
                selection_criteria: { ...criteria, include_without_text: event.target.checked },
              })
            }
          }}
        />
        Incluir avaliações sem texto
      </label>

      <label>
        Tom padrão das respostas (opcional, até 30 caracteres: letras, espaços e hífens)
        <input
          ref={toneRef}
          type="text"
          list="tons-sugeridos"
          maxLength={30}
          value={draft.default_tone}
          placeholder="Ex.: cordial (vazio usa o padrão)"
          aria-disabled={busy}
          aria-invalid={toneError || undefined}
          aria-describedby={toneError ? 'automacao-status' : undefined}
          onChange={event => {
            if (!busy) onChange({ ...draft, default_tone: event.target.value })
          }}
        />
        <datalist id="tons-sugeridos">
          {SUGGESTED_TONES.map(tone => (
            <option key={tone} value={tone} />
          ))}
        </datalist>
      </label>

      {draft.enabled && !hasAnySelection(criteria) && (
        <p className="alert">
          Com nenhuma nota nem recomendação marcada, nenhuma avaliação entrará na automação.
        </p>
      )}

      <p className="notice">
        Esta tela salva os critérios por comércio. A execução automática chega na tarefa 04-02 e, no
        modo simulado, nenhuma resposta é publicada no Google ou no Facebook.
      </p>

      <div className="automation-actions">
        <button type="submit" aria-disabled={busy}>
          Salvar configuração
        </button>
        {(conflict || reloadFailed) && !busy && (
          <button ref={reloadRef} type="button" onClick={onReload}>
            Carregar configuração atual
          </button>
        )}
      </div>

      {reloadFailed && !busy && (
        <p className="notice">
          A configuração foi salva, mas não foi possível confirmar a releitura do servidor.
        </p>
      )}

      <p id="automacao-status" role="status" aria-live="polite">
        {message}
      </p>
    </form>
  )
}

export function AutomationScreen({
  client,
  commerceId,
}: {
  client: SupabaseClient
  commerceId: string
}) {
  const [config, setConfig] = useState<AutomationConfig | null>(null)
  const [draft, setDraft] = useState<AutomationDraft | null>(null)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toneError, setToneError] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [reloadFailed, setReloadFailed] = useState(false)
  const [message, setMessage] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const toneRef = useRef<HTMLInputElement>(null)
  const reloadRef = useRef<HTMLButtonElement>(null)
  const lock = getAutomationLock(commerceId)
  const retryInitial = useCallback(() => setRetryKey(key => key + 1), [])

  useEffect(() => {
    let active = true
    setLoadError('')
    loadAutomationConfig(client, commerceId)
      .then(loaded => {
        if (!active) return
        setConfig(loaded)
        setDraft({
          enabled: loaded.enabled,
          selection_criteria: loaded.selection_criteria,
          default_tone: loaded.default_tone,
        })
      })
      .catch(error => {
        if (!active) return
        const err = (typeof error === 'object' && error !== null ? error : {}) as {
          code?: string
          message?: string
        }
        setLoadError(automationErrorMessage(err, 'load'))
      })
    return () => {
      active = false
    }
  }, [client, commerceId, retryKey])

  if (loadError && !draft) {
    return (
      <>
        <p>{loadError}</p>
        <button type="button" onClick={retryInitial}>
          Tentar novamente
        </button>
      </>
    )
  }
  if (!config || !draft) return <p>Carregando configuração da automação…</p>

  const io = {
    setBusy,
    setMessage,
    setToneError,
    setConflict,
    setReloadFailed,
    onSaved: (version: number) => {
      setConfig(current =>
        current
          ? {
            ...current,
            ...draft,
            default_tone: draft.default_tone.normalize('NFC').trim(),
            config_version: version,
            config_status: 'ok',
          }
          : current)
    },
    reload: () => loadAutomationConfig(client, commerceId),
    onReloaded: (latest: AutomationConfig) => {
      setConfig(latest)
      setDraft({
        enabled: latest.enabled,
        selection_criteria: latest.selection_criteria,
        default_tone: latest.default_tone,
      })
    },
    onToneError: () => queueMicrotask(() => toneRef.current?.focus()),
    onConflict: () => queueMicrotask(() => reloadRef.current?.focus()),
  }

  return (
    <AutomationForm
      draft={draft}
      version={config.config_version}
      configStatus={config.config_status}
      updatedAt={config.updated_at}
      busy={busy}
      toneError={toneError}
      conflict={conflict}
      reloadFailed={reloadFailed}
      message={message}
      toneRef={toneRef}
      reloadRef={reloadRef}
      onChange={setDraft}
      onSave={() => void submitAutomationConfig(lock, client, commerceId, config.config_version, draft, io)}
      onReload={() => void runReloadAutomation(lock, io)}
    />
  )
}
