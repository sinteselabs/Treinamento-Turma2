import { useEffect, useState, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'

type Commerce = { id: string; name: string }

// D-006 / T-029: map PostgreSQL SQLSTATE codes from public.create_commerce to pt-BR UI feedback.
export function formatCommerceCreateError(error: { code?: string } | null): string {
  if (!error) return ''
  if (error.code === '23505') return 'Esta conta já possui um comércio cadastrado.'
  if (error.code === '28000') return 'Sua sessão expirou. Entre novamente.'
  return 'Não foi possível cadastrar o comércio. Confirme seu e-mail e tente novamente.'
}

// FR-02 / FR-13 / D-010: RLS controls the list; the RPC derives the owner from Auth.
export function CommercePanel({ client, session, onCreated }: {
  client: SupabaseClient
  session: Session
  onCreated?: () => void
}) {
  const [commerces, setCommerces] = useState<Commerce[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [commerceName, setCommerceName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    async function loadCommerces() {
      try {
        const { data, error } = await client.from('commerces').select('id, name').order('name')
        if (!active) return
        setLoadError(Boolean(error))
        setCommerces(error ? null : (data ?? []))
      } catch {
        if (active) {
          setLoadError(true)
          setCommerces(null)
        }
      }
    }
    void loadCommerces()
    return () => { active = false }
  }, [client, session.user.id, refreshKey])

  async function createCommerce(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const trimmedCommerce = commerceName.trim()
    const trimmedOwner = ownerName.trim()
    if (!trimmedCommerce || !trimmedOwner) {
      setMessage('Preencha o nome do comércio e o seu nome.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client.rpc('create_commerce', {
        p_commerce_name: trimmedCommerce,
        p_owner_name: trimmedOwner,
      })
      if (error) {
        setMessage(formatCommerceCreateError(error))
      } else {
        setCommerceName('')
        setOwnerName('')
        setMessage('Comércio cadastrado.')
        setCommerces(null)
        setRefreshKey(key => key + 1)
        onCreated?.()
      }
    } catch {
      setMessage('Não foi possível cadastrar o comércio. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Comércios da conta" className="onboarding-card">
      <h2>Sou dono — cadastrar meu comércio</h2>
      {commerces === null && !loadError && <p>Preparando formulário…</p>}
      {loadError && <>
        <p className="alert">Não foi possível verificar os comércios desta conta.</p>
        <button type="button" className="button-outline" onClick={() => {
          setLoadError(false)
          setRefreshKey(key => key + 1)
        }}>Tentar novamente</button>
      </>}
      {commerces && commerces.length > 0 && (
        <ul>{commerces.map(commerce => <li key={commerce.id}>{commerce.name}</li>)}</ul>
      )}
      {commerces?.length === 0 && <>
        <p>Etapa 1 de 4 · Cadastre seu comércio. Depois, escolha Google ou Facebook para experimentar o modo simulado.</p>
        <form onSubmit={createCommerce}>
          <label>Nome do comércio
            <input required maxLength={120} placeholder="Ex.: Padaria Central" value={commerceName}
              onChange={event => setCommerceName(event.target.value)} />
          </label>
          <label>Seu nome
            <input required maxLength={100} autoComplete="name" placeholder="Ex.: Maria Silva" value={ownerName}
              onChange={event => setOwnerName(event.target.value)} />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Cadastrando…' : 'Cadastrar comércio e continuar'}
          </button>
        </form>
      </>}
      <p role="status" aria-live="polite" className="status-banner">{message}</p>
    </section>
  )
}
