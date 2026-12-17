import { suggestReply } from './suggestion'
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

function summarizeRule(draft: AutomationDraft): string {
  const { ratings, recommendation_types, include_without_text } = draft.selection_criteria
  if (!draft.enabled) return 'Automação desligada: nenhuma resposta será enviada automaticamente.'
  if (ratings.length === 0 && recommendation_types.length === 0) {
    return 'Automação ligada, mas sem critérios selecionados.'
  }
  const parts: string[] = []
  if (ratings.length > 0) parts.push(`Google (${ratings.join(', ')}★)`)
  if (recommendation_types.length > 0) {
    const labels = recommendation_types.map(t => (t === 'positive' ? 'positivas' : 'negativas'))
    parts.push(`Facebook (${labels.join(' e ')})`)
  }
  const textRule = include_without_text ? 'com ou sem texto' : 'somente com texto'
  const tone = draft.default_tone.trim() || 'padrão'
  return `Regra ativa: responder ${parts.join(' e ')}, ${textRule}, em tom ${tone}.`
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
  const normalizedTone = draft.default_tone.trim().toLowerCase()
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!busy) onSave()
  }

  return (
    <form className="automation-form" onSubmit={handleSubmit} aria-labelledby="pagina-titulo">
      <div className="automation-header">
        <p className="automation-meta">
          Versão {version}
          {configStatus !== 'ok' && ` · ${STATUS_NOTE[configStatus]}`}
          {configStatus === 'ok' && updatedAt && ` · Atualizada em ${DATE.format(new Date(updatedAt))}`}
        </p>
        <span className={`badge ${configStatus === 'invalid' ? 'badge-alert' : draft.enabled ? 'badge-ok' : 'badge-neutral'}`}>
          {configStatus === 'unconfigured' ? 'Não configurada' : draft.enabled ? 'Automação ativa' : draft.assisted ? 'Sugestões da IA' : 'Resposta manual'}
        </span>
      </div>

      <fieldset disabled={busy}>
        <legend>Como deseja responder?</legend>
        {(['manual', 'assisted', 'auto'] as const).map((mode, index) => (
          <label className="automation-toggle" key={mode}>
            <input type="radio" name="mode"
              checked={(draft.enabled ? 'auto' : draft.assisted ? 'assisted' : 'manual') === mode}
              onChange={() => onChange({ ...draft, enabled: mode === 'auto', assisted: mode === 'assisted' })} />
            {['Responder manualmente', 'Receber sugestões da IA', 'Responder automaticamente'][index]}
          </label>
        ))}
        <p>{draft.enabled ? 'Confira os critérios antes de salvar. Recomendamos revisar pessoalmente as avaliações negativas.'
          : draft.assisted ? 'Peça uma sugestão ao abrir uma avaliação simulada. Você revisa e decide se quer publicar.'
          : 'Você escreve e publica cada resposta.'}</p>
      </fieldset>

      {draft.enabled && <>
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

      </>}
      <div className="tone-field">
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
        <div className="tone-chips" role="group" aria-label="Sugestões rápidas de tom">
          <span className="muted">Sugestões:</span>
          {SUGGESTED_TONES.map(tone => (
            <button
              key={tone}
              type="button"
              className="tone-chip"
              aria-pressed={normalizedTone === tone}
              aria-disabled={busy}
              onClick={() => {
                if (!busy) onChange({ ...draft, default_tone: tone })
              }}
            >
              {tone}
            </button>
          ))}
        </div>
      </div>

      <p className="automation-summary">{summarizeRule(draft)}</p>

      {draft.enabled && !hasAnySelection(criteria) && (
        <p className="alert">
          Com nenhuma nota nem recomendação marcada, nenhuma avaliação entrará na automação.
        </p>
      )}

      <p className="notice">
        No modo simulado, nenhuma resposta é publicada no Google ou no Facebook.
      </p>

      <div className="automation-actions">
        <button type="submit" aria-disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar configuração'}
        </button>
        {(conflict || reloadFailed) && !busy && (
          <button ref={reloadRef} type="button" className="button-outline" onClick={onReload}>
            Carregar configuração atual
          </button>
        )}
      </div>

      {reloadFailed && !busy && (
        <p className="notice">
          A configuração foi salva, mas não foi possível confirmar a releitura do servidor.
        </p>
      )}

      <p id="automacao-status" role="status" aria-live="polite" className="status-banner">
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
  const [preview, setPreview] = useState('')
  const [testing, setTesting] = useState(false)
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
          enabled: loaded.enabled, assisted: loaded.assisted,
          selection_criteria: loaded.config_status === 'unconfigured'
            ? { ratings: [4, 5], recommendation_types: ['positive'], include_without_text: false }
            : loaded.selection_criteria,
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
        enabled: latest.enabled, assisted: latest.assisted,
        selection_criteria: latest.selection_criteria,
        default_tone: latest.default_tone,
      })
    },
    onToneError: () => queueMicrotask(() => toneRef.current?.focus()),
    onConflict: () => queueMicrotask(() => reloadRef.current?.focus()),
  }

  return (
    <>
    <AutomationForm
      draft={draft}
      version={config.config_version}
      configStatus={config.config_status}
      updatedAt={config.updated_at}
      busy={busy || testing}
      toneError={toneError}
      conflict={conflict}
      reloadFailed={reloadFailed}
      message={message}
      toneRef={toneRef}
      reloadRef={reloadRef}
      onChange={next => { setPreview(''); setDraft(next) }}
      onSave={() => void submitAutomationConfig(lock, client, commerceId, config.config_version, draft, io)}
      onReload={() => void runReloadAutomation(lock, io)}
    />
    <section className="settings-card">
      {config.config_status === 'ok' && <p className="eyebrow">Etapa 4 de 4 · Teste opcional</p>}
      <h2>Experimentar com uma avaliação fictícia</h2>
      <p>Google · 5 estrelas · “Adorei o atendimento! Vou voltar!”</p>
      <button type="button" disabled={testing || busy} onClick={async () => {
        setTesting(true)
        try {
          setPreview(await suggestReply(client, commerceId, null, draft.default_tone))
        } catch {
          setPreview('Não foi possível obter uma sugestão. Confira o tom e tente novamente em alguns segundos.')
        } finally {
          setTesting(false)
        }
      }}>{testing ? 'Gerando…' : 'Testar resposta da IA'}</button>
      <p role="status">{preview}</p>
      <a className="action-link" href="#/avaliacoes">Ir para avaliações</a>
    </section>
    </>
  )
}
