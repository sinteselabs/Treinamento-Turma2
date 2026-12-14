import { useEffect, useState, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { CommercePanel } from './CommercePanel'

type Mode = 'login' | 'register' | 'recover' | 'update'

export function AuthPanel({ client }: { client: SupabaseClient }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    const { data: { subscription } } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') setMode('update')
    })
    client.auth.getSession().then(({ data, error }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
      if (error) setMessage('Não foi possível verificar a sessão. Tente novamente.')
    }).catch(() => {
      if (active) {
        setLoading(false)
        setMessage('Não foi possível verificar a sessão. Tente novamente.')
      }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [client])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      if (mode === 'login') {
        const { error } = await client.auth.signInWithPassword({ email, password })
        setMessage(error ? 'E-mail ou senha inválidos.' : '')
      } else if (mode === 'register') {
        const { error } = await client.auth.signUp({
          email, password, options: { emailRedirectTo: window.location.origin },
        })
        setMessage(error
          ? 'Não foi possível concluir o cadastro. Verifique os dados e tente novamente.'
          : 'Confira seu e-mail para confirmar o cadastro, se a confirmação estiver habilitada.')
      } else if (mode === 'recover') {
        await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        setMessage('Se houver uma conta para este e-mail, você receberá instruções de recuperação.')
      } else {
        const { error } = await client.auth.updateUser({ password })
        if (error) {
          setMessage('Não foi possível alterar a senha. Tente novamente.')
        } else {
          setPassword('')
          setMode('login')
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
    setBusy(true)
    try {
      const { error } = await client.auth.signOut()
      if (error) setMessage('Não foi possível sair. Tente novamente.')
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
          <h2>Conta conectada</h2>
          <p>Você entrou como {session.user.email}.</p>
          <CommercePanel client={client} session={session} />
          <button type="button" onClick={signOut} disabled={busy}>Sair</button>
        </>
      ) : (
        <>
          <h2>{mode === 'register' ? 'Criar conta' : mode === 'recover' ? 'Recuperar senha' : mode === 'update' ? 'Definir nova senha' : 'Entrar'}</h2>
          <form onSubmit={submit}>
            {mode !== 'update' && (
              <label>E-mail
                <input type="email" autoComplete="email" required value={email}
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
            <button type="submit" disabled={busy}>
              {mode === 'register' ? 'Criar conta' : mode === 'recover' ? 'Enviar instruções' : mode === 'update' ? 'Salvar nova senha' : 'Entrar'}
            </button>
          </form>
          {mode === 'login' && <button type="button" onClick={googleSignIn} disabled={busy}>Entrar com Google</button>}
          <nav aria-label="Outras opções de acesso">
            {mode !== 'login' && <button type="button" onClick={() => setMode('login')}>Voltar para entrar</button>}
            {mode === 'login' && <>
              <button type="button" onClick={() => setMode('register')}>Criar conta</button>
              <button type="button" onClick={() => setMode('recover')}>Esqueci minha senha</button>
            </>}
          </nav>
        </>
      )}
      <p role="status" aria-live="polite">{message}</p>
    </section>
  )
}
