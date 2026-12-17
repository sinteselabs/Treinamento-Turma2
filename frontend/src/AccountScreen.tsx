import { TechnicalId } from './TechnicalId'
import { useState, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { ROLE_LABEL, type Access } from './access'
import { applyTheme, useTheme } from './ThemeToggle'
import { initials } from './team'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })

export function validatePasswordUpdate(password: string, confirm: string): string | null {
  if (password.length < 6) return 'A nova senha deve ter pelo menos 6 caracteres.'
  if (password !== confirm) return 'As senhas digitadas não conferem.'
  return null
}

function resolveProviderLabel(session: Session): string {
  const provider = session.user.app_metadata?.provider
  if (provider === 'google') return 'Google'
  return 'E-mail e senha'
}

export function AccountScreen({
  client,
  session,
  accesses,
  activeMemberId,
  onSelectCommerce,
}: {
  client: SupabaseClient
  session: Session
  accesses: Access[]
  activeMemberId: string
  onSelectCommerce: (memberId: string) => void
}) {
  const theme = useTheme()
  const [visible, setVisible] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [tone, setTone] = useState<'neutral' | 'ok' | 'error'>('neutral')

  const email = session.user.email ?? 'Sem e-mail'
  const confirmed = Boolean(session.user.email_confirmed_at || session.user.confirmed_at)
  const createdAt = session.user.created_at ? DATE.format(new Date(session.user.created_at)) : null

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const validation = validatePasswordUpdate(password, confirm)
    if (validation) {
      setMessage(validation)
      setTone('error')
      return
    }
    setBusy(true)
    setMessage('')
    setTone('neutral')
    try {
      const { error } = await client.auth.updateUser({ password })
      if (error) {
        setMessage('Não foi possível atualizar a senha agora. Tente novamente.')
        setTone('error')
      } else {
        setPassword('')
        setConfirm('')
        setMessage('Senha atualizada com sucesso.')
        setTone('ok')
      }
    } catch {
      setMessage('Não foi possível atualizar a senha agora. Tente novamente.')
      setTone('error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="settings-grid">
      <section className="settings-card" aria-labelledby="conta-perfil-titulo">
        <div className="card-head">
          <div className="review-author-head">
            <span className="avatar" aria-hidden="true">{initials(email) || email.slice(0, 2).toUpperCase()}</span>
            <h2 id="conta-perfil-titulo">Dados da conta</h2>
          </div>
          <span className={`badge ${confirmed ? 'badge-ok' : 'badge-neutral'}`}>
            {confirmed ? 'E-mail confirmado' : 'Confirmação pendente'}
          </span>
        </div>
        <dl className="settings-dl">
          <dt>E-mail</dt>
          <dd>{email}</dd>
          <dt>Forma de acesso</dt>
          <dd>{resolveProviderLabel(session)}</dd>

          {createdAt && <>
            <dt>Conta criada em</dt>
            <dd>{createdAt}</dd>
          </>}
        </dl>
        <TechnicalId id={session.user.id} />
      </section>

      <section className="settings-card" aria-labelledby="conta-aparencia-titulo">
        <h2 id="conta-aparencia-titulo">Aparência do site</h2>
        <p className="muted">Escolha entre o tema escuro ou o tema claro. A preferência fica salva neste navegador.</p>
        <div className="theme-choices" role="group" aria-label="Tema da interface">
          <button
            type="button"
            className="theme-choice"
            aria-pressed={theme === 'dark'}
            onClick={() => applyTheme('dark')}
          >
            <strong>Escuro</strong>
            <span className="muted">Fundo escuro e destaque violeta</span>
          </button>
          <button
            type="button"
            className="theme-choice"
            aria-pressed={theme === 'light'}
            onClick={() => applyTheme('light')}
          >
            <strong>Claro</strong>
            <span className="muted">Fundo claro com destaque marrom</span>
          </button>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="conta-senha-titulo">
        <h2 id="conta-senha-titulo">Segurança e senha</h2>
        <p className="muted">
          {resolveProviderLabel(session) === 'Google'
            ? 'Definir uma senha permite entrar também com e-mail e senha.'
            : 'Atualize sua senha de acesso quando desejar.'}
        </p>
        <form onSubmit={submitPassword}>
          <label>Nova senha (mínimo 6 caracteres)
            <input
              type={visible ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
          </label>
          <label>Confirmar nova senha
            <input
              type={visible ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirm}
              onChange={event => setConfirm(event.target.value)}
            />
          </label>
          <button type="button" onClick={() => setVisible(!visible)}>{visible ? 'Ocultar senhas' : 'Mostrar senhas'}</button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Salvando…' : 'Atualizar senha'}
          </button>
        </form>
        <p
          role="status"
          aria-live="polite"
          className={tone === 'error' ? 'alert' : tone === 'ok' ? 'notice-ok' : 'status-banner'}
        >
          {message}
        </p>
      </section>

      <section className="settings-card" aria-labelledby="conta-comercios-titulo">
        <h2 id="conta-comercios-titulo">Comércios desta conta ({accesses.length})</h2>
        <ul className="settings-list" role="list">
          {accesses.map(item => (
            <li key={item.memberId}>
              <div>
                <strong>{item.commerceName}</strong>
                <span className="muted">Papel: {ROLE_LABEL[item.role]}</span>
              </div>
              {item.memberId === activeMemberId ? (
                <span className="badge badge-ok">Em uso</span>
              ) : (
                <button
                  type="button"
                  className="button-outline"
                  onClick={() => {
                    onSelectCommerce(item.memberId)
                    window.location.hash = '#/avaliacoes'
                  }}
                >
                  Abrir comércio
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
