import { suggestReply } from './suggestion'
import { useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './responses.css'
import type { Permission } from './access'
import {
  RESPONSE_ORIGIN_LABEL, RESPONSE_STATUS_LABEL, canEditOrDeleteState, canReconcileResponse,
  createManualResponse, deleteManualResponse, editManualResponse, invokeResponseAction,
  responseErrorMessage, runPublishOrReconcile, runResponseMutation, validateResponseBody,
  type ReviewResponse,
} from './responses'

export function ReviewResponseView({
  response,
  responseKnown = true,
  responseLoadError = '',
  permissions,
  draft,
  editing,
  busy,
  conflict,
  message,
  onSuggest,
  onDraftChange,
  onStartEdit,
  onCancelEdit,
  onCreate,
  onSaveEdit,
  onDelete,
  onPublish,
  onReconcile,
  onReload,
}: {
  response: ReviewResponse | null
  responseKnown?: boolean
  responseLoadError?: string
  permissions: Record<Permission, boolean>
  draft: string
  editing: boolean
  busy: boolean
  conflict: boolean
  message: string
  onSuggest?: () => void
  onDraftChange: (text: string) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onCreate: () => void
  onSaveEdit: () => void
  onDelete: () => void
  onPublish: () => void
  onReconcile: () => void
  onReload: () => void
}) {
  if (!responseKnown) {
    return (
      <section className="response-panel" aria-label="Resposta da avaliação">
        <div className="card-head">
          <h3>Resposta</h3>
        </div>
        <p className="alert">
          {responseLoadError || 'Não foi possível confirmar o estado da resposta.'}
        </p>
        <div className="response-actions">
          <button type="button" className="button-outline" aria-disabled={busy} onClick={() => { if (!busy) onReload() }}>
            Recarregar resposta
          </button>
        </div>
        <p role="status" aria-live="polite" className="status-banner">
          {message}
        </p>
      </section>
    )
  }

  const hasActive = response !== null && response.status !== 'deleted'
  const showCreate = !hasActive && permissions.write_responses
  const editable = hasActive && canEditOrDeleteState(response.status)
  const publishedImmutable = hasActive && response.status === 'published' &&
    (permissions.edit_responses || permissions.delete_responses)

  return (
    <section className="response-panel" aria-label="Resposta da avaliação">
      <div className="card-head">
        <h3>Resposta</h3>
        {hasActive && (
          <span className={`badge ${response.status === 'published' ? 'badge-ok' : 'badge-neutral'}`}>
            {RESPONSE_STATUS_LABEL[response.status]}
          </span>
        )}
      </div>

      {response?.status === 'deleted' && (
        <p className="notice">A resposta anterior foi apagada.</p>
      )}

      {hasActive && !editing && (
        <>
          <p className="review-meta">
            <span>{RESPONSE_ORIGIN_LABEL[response.origin]}</span>
            <span>·</span>
            <span>Versão {response.version}</span>
          </p>
          <p className="response-body">{response.body || 'Sem texto.'}</p>
        </>
      )}

      {showCreate && onSuggest && <button type="button" disabled={busy || Boolean(draft)} onClick={onSuggest}>
        Gerar resposta com IA
      </button>}
      {(showCreate || editing) && (
        <label>
          {editing ? 'Editar resposta' : 'Escrever resposta manual'}
          <textarea
            rows={4}
            value={draft}
            aria-disabled={busy}
            placeholder="Digite a resposta para esta avaliação…"
            onChange={event => {
              if (!busy) onDraftChange(event.target.value)
            }}
          />
        </label>
      )}

      <div className="response-actions">
        {showCreate && (
          <button type="button" className="primary" aria-disabled={busy} onClick={() => { if (!busy) onCreate() }}>
            Salvar resposta
          </button>
        )}

        {editing && (
          <>
            <button type="button" className="primary" aria-disabled={busy} onClick={() => { if (!busy) onSaveEdit() }}>
              Salvar edição
            </button>
            <button type="button" className="button-outline" aria-disabled={busy} onClick={() => { if (!busy) onCancelEdit() }}>
              Cancelar
            </button>
          </>
        )}

        {hasActive && !editing && editable && permissions.edit_responses && (
          <button type="button" className="button-outline" aria-disabled={busy} onClick={() => { if (!busy) onStartEdit() }}>
            Editar resposta
          </button>
        )}

        {hasActive && !editing && editable && permissions.delete_responses && (
          <button type="button" className="button-danger-outline" aria-disabled={busy} onClick={() => { if (!busy) onDelete() }}>
            Apagar resposta
          </button>
        )}

        {hasActive && !editing && response.status === 'ready' && permissions.publish_responses && (
          <button type="button" className="primary" aria-disabled={busy} onClick={() => { if (!busy) onPublish() }}>
            Publicar resposta
          </button>
        )}

        {hasActive && !editing && canReconcileResponse(response) && permissions.publish_responses && (
          <button type="button" className="button-outline" aria-disabled={busy} onClick={() => { if (!busy) onReconcile() }}>
            Consultar confirmação
          </button>
        )}

        {conflict && !busy && (
          <button type="button" className="button-outline" onClick={onReload}>
            Recarregar resposta
          </button>
        )}
      </div>

      {publishedImmutable && (
        <p className="notice">
          Edição e exclusão após publicação estão indisponíveis para este canal.
        </p>
      )}

      {!hasActive && !permissions.write_responses && (
        <p className="notice">Você não tem permissão para escrever respostas.</p>
      )}

      <p role="status" aria-live="polite" className="status-banner">
        {message}
      </p>
    </section>
  )
}

// Mount with key={reviewId} so switching reviews resets draft/message while in-place
// mutations keep their confirmation message across status/version updates.
export function ReviewResponsePanel({
  client,
  commerceId,
  reviewId,
  assisted = false,
  initialResponse,
  responseKnown,
  responseLoadError,
  permissions,
  onResponseUpdated,
  onReloadReview,
}: {
  client: SupabaseClient
  commerceId: string
  reviewId: string
  assisted?: boolean
  initialResponse: ReviewResponse | null
  responseKnown: boolean
  responseLoadError: string
  permissions: Record<Permission, boolean>
  onResponseUpdated: (updated: ReviewResponse) => void
  onReloadReview: () => Promise<ReviewResponse | null>
}) {
  const [suggested, setSuggested] = useState(false)
  const [draft, setDraft] = useState(initialResponse?.body ?? '')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [message, setMessage] = useState('')
  const lock = useRef(false)

  const io = {
    setBusy,
    setMessage,
    setConflict,
    onResponse: (updated: ReviewResponse) => {
      onResponseUpdated(updated)
      setDraft(updated.body ?? '')
      setEditing(false)
    },
    reload: async () => { await onReloadReview() },
  }

  const handleCreate = () => {
    if (!responseKnown) return
    const check = validateResponseBody(draft)
    if (!check.ok) {
      setMessage(check.message)
      return
    }
    void runResponseMutation(
      lock,
      io,
      () => createManualResponse(client, commerceId, reviewId, check.value, suggested),
      'Resposta salva e pronta para publicação.',
    )
  }

  const handleSaveEdit = () => {
    if (!initialResponse) return
    const check = validateResponseBody(draft)
    if (!check.ok) {
      setMessage(check.message)
      return
    }
    void runResponseMutation(
      lock,
      io,
      () => editManualResponse(client, commerceId, initialResponse.id, initialResponse.version, check.value),
      'Resposta atualizada.',
    )
  }

  const handleDelete = () => {
    if (!initialResponse) return
    void runResponseMutation(
      lock,
      io,
      () => deleteManualResponse(client, commerceId, initialResponse.id, initialResponse.version),
      'Resposta apagada.',
    )
  }

  const handlePublish = () => {
    if (!initialResponse) return
    void runPublishOrReconcile(
      lock,
      io,
      () => invokeResponseAction(client, {
        action: 'publish',
        commerce_id: commerceId,
        response_id: initialResponse.id,
        expected_version: initialResponse.version,
      }),
    )
  }

  const handleReconcile = () => {
    if (!initialResponse) return
    void runPublishOrReconcile(
      lock,
      io,
      () => invokeResponseAction(client, {
        action: 'reconcile',
        commerce_id: commerceId,
        response_id: initialResponse.id,
      }),
    )
  }

  const handleReload = () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setMessage('Recarregando resposta…')
    onReloadReview()
      .then(latest => {
        setDraft(latest?.body ?? '')
        setEditing(false)
        setConflict(false)
        setMessage('Resposta atual carregada.')
      })
      .catch(error => {
        const err = (typeof error === 'object' && error !== null ? error : {}) as { code?: string }
        setMessage(responseErrorMessage(err))
      })
      .finally(() => {
        lock.current = false
        setBusy(false)
      })
  }

  return (
    <ReviewResponseView
      response={initialResponse}
      responseKnown={responseKnown}
      responseLoadError={responseLoadError}
      permissions={permissions}
      draft={draft}
      editing={editing}
      busy={busy}
      conflict={conflict}
      message={message}
      onSuggest={assisted ? async () => {
        if (lock.current || draft) return
        lock.current = true
        setBusy(true)
        try {
          setDraft(await suggestReply(client, commerceId, reviewId))
          setSuggested(true)
          setMessage('Revise a sugestão antes de salvar. Nada foi publicado.')
        } catch {
          setMessage('Sugestão indisponível. Escreva a resposta ou tente novamente em alguns segundos.')
        } finally {
          setBusy(false)
          lock.current = false
        }
      } : undefined}
      onDraftChange={text => { if (!text) setSuggested(false); setDraft(text) }}
      onStartEdit={() => {
        setDraft(initialResponse?.body ?? '')
        setEditing(true)
        setConflict(false)
        setMessage('')
      }}
      onCancelEdit={() => {
        setDraft(initialResponse?.body ?? '')
        setEditing(false)
        setConflict(false)
        setMessage('')
      }}
      onCreate={handleCreate}
      onSaveEdit={handleSaveEdit}
      onDelete={handleDelete}
      onPublish={handlePublish}
      onReconcile={handleReconcile}
      onReload={handleReload}
    />
  )
}
