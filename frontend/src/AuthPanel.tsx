import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { AppShell } from './AppShell'

type Mode = 'login' | 'register' | 'recover' | 'update'

// T-029: clear in-memory password whenever an authenticated session ends.
export function nextPasswordForSession(
  nextSession: Session | null,
  currentPassword: string,
): string {
  return nextSession ? currentPassword : ''
}

export function resolveRecoverMessage(error: { message?: string } | null): string {
  if (error) {
    return 'Não foi possível enviar as instruções agora. Aguarde alguns minutos e tente novamente.'
  }
  return 'Se houver uma conta para este e-mail, você receberá instruções de recuperação.'
}

// T-019: cada evento invalida leituras e prazos da sessão anterior.
export function watchSession(
  auth: SupabaseClient['auth'],
  show: (session: Session | null, notice: string, recovery: boolean) => void,
) {
  let active = true
  let signedOut = false
  let revision = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let currentUser: string | undefined
  let recoveryUser: string | undefined
  const expired = 'Sua sessão expirou. Entre novamente.'
  const failed = 'Não foi possível verificar a sessão. Tente novamente.'

  function apply(session: Session | null, notice = '', recovery = false) {
    if (!active) return
    const version = ++revision
    clearTimeout(timer)
    const deadline = (session?.expires_at ?? 0) * 1000
    if (!session || !Number.isFinite(deadline) || deadline <= Date.now()) {
      currentUser = undefined
      recoveryUser = undefined
      show(null, session ? expired : notice, false)
      return
    }
    currentUser = session.user.id
    if (recovery || recoveryUser !== session.user.id) {
      recoveryUser = recovery ? session.user.id : undefined
    }
    show(session, '', !!recoveryUser)
    function checkDeadline() {
      if (!active || revision !== version) return
      const remaining = deadline - Date.now()
      if (remaining > 0) {
        timer = setTimeout(checkDeadline, Math.min(remaining, 2_147_483_647))
        return
      }
      // Oculta os dados antes de consultar uma possível renovação silenciosa.
      show(null, expired, false)
      void read(version, expired)
    }
    checkDeadline()
  }

  async function read(version: number, notice: string) {
    try {
      const { data, error } = await auth.getSession()
      if (version === revision) apply(error ? null : data.session, error ? failed : notice)
    } catch {
      if (version === revision) apply(null, failed)
    }
  }

  const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
    // Uma renovação atrasada não inicia uma nova sessão após a saída.
    if (event === 'SIGNED_OUT') signedOut = true
    else if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') signedOut = false
    else if (signedOut) return
    apply(event === 'SIGNED_OUT' ? null : session, '', event === 'PASSWORD_RECOVERY')
  })
  if (!revision) void read(revision, '')
  return {
    finishRecovery() {
      recoveryUser = undefined
    },
    async signOut() {
      const user = currentUser
      const result = recoveryUser
        ? await auth.signOut({ scope: 'local' })
        : await auth.signOut()
      if (!result.error && (currentUser === user || (!currentUser && !signedOut))) {
        signedOut = true
        apply(null)
      }
      return result
    },
    stop() {
      active = false
      clearTimeout(timer)
      subscription.unsubscribe()
    },
  }
}

export function AuthPanel({ client }: { client: SupabaseClient }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  function switchMode(nextMode: Mode) {
    setMode(nextMode)
    setPassword('')
    setMessage('')
  }

  const watcher = useRef<ReturnType<typeof watchSession> | null>(null)
  useEffect(() => {
    const current = watchSession(client.auth, (next, notice, recovery) => {
      setSession(next)
      setLoading(false)
      setPassword(value => nextPasswordForSession(next, value))
      setMessage(notice)
      if (!recovery) setMode('login')
      else setMode('update')
    })
    watcher.current = current
    return () => current.stop()
  }, [client])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      if (mode === 'login') {
        const { error } = await client.auth.signInWithPassword({ email, password })
        if (!error) setPassword('')
        setMessage(error ? 'E-mail ou senha inválidos.' : '')
      } else if (mode === 'register') {
        const { error } = await client.auth.signUp({
          email, password, options: { emailRedirectTo: window.location.origin },
        })
        if (!error) setPassword('')
        setMessage(error
          ? 'Não foi possível concluir o cadastro. Verifique os dados e tente novamente.'
          : 'Confira seu e-mail para confirmar o cadastro, se a confirmação estiver habilitada.')
      } else if (mode === 'recover') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        })
        setMessage(resolveRecoverMessage(error))
      } else {
        const { error } = await client.auth.updateUser({ password })
        if (error) {
          setMessage('Não foi possível alterar a senha. Tente novamente.')
        } else {
          setPassword('')
          setMode('login')
          watcher.current?.finishRecovery()
          setMessage('Senha atualizada.')
        }
      }
    } catch {
      setMessage('Não foi possível concluir a operação. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  async function googleSignIn() {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: window.location.origin },
      })
      if (error) setMessage('Não foi possível entrar com Google. Tente novamente.')
    } catch {
      setMessage('Não foi possível entrar com Google. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (busy) return
    setBusy(true)
    try {
      const { error } = await watcher.current!.signOut()
      if (error) {
        setMessage('Não foi possível sair. Tente novamente.')
      }
    } catch {
      setMessage('Não foi possível sair. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p>Carregando acesso…</p>

  return (
    <section aria-label="Acesso à conta">
      {session && mode !== 'update' ? (
        <>
          <AppShell key={session.user.id} client={client} session={session}
            onSignOut={() => void signOut()} signingOut={busy} />
        </>
      ) : (
        <>
          <h2>{mode === 'register' ? 'Criar conta' : mode === 'recover' ? 'Recuperar senha' : mode === 'update' ? 'Definir nova senha' : 'Entrar'}</h2>
          <form onSubmit={submit}>
            {mode !== 'update' && (
              <label>E-mail
                <input type="email" autoComplete="email" required value={email} placeholder="voce@comercio.com.br"
                  onChange={event => setEmail(event.target.value)} />
              </label>
            )}
            {mode !== 'recover' && (
              <label>Senha
                <input type="password" required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password} onChange={event => setPassword(event.target.value)} />
              </label>
            )}
            <button type="submit" className="primary" disabled={busy}>
              {busy && mode === 'login' ? 'Entrando…'
                : mode === 'register' ? 'Criar conta' : mode === 'recover' ? 'Enviar instruções' : mode === 'update' ? 'Salvar nova senha' : 'Entrar'}
            </button>
          </form>
          {/* Wireframe 03-00: e-mail and password first; the other ways in stay as secondary actions. */}
          <nav aria-label="Outras opções de acesso" className="secondary-actions">
            {mode === 'login' && <button type="button" onClick={googleSignIn} disabled={busy}>Entrar com Google</button>}
            {mode !== 'login' && <button type="button" disabled={busy} onClick={mode === 'update' ? signOut : () => switchMode('login')}>Voltar para entrar</button>}
            {mode === 'login' && <>
              <button type="button" disabled={busy} onClick={() => switchMode('register')}>Criar conta</button>
              <button type="button" disabled={busy} onClick={() => switchMode('recover')}>Esqueci minha senha</button>
            </>}
          </nav>
        </>
      )}
      <p role="status" aria-live="polite">{message}</p>
      {!session && <p className="muted">Cada comércio acessa somente os próprios dados e as ações liberadas pelo dono.</p>}
    </section>
  )
}
