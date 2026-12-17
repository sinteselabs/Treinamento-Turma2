import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import {
  ROLE_LABEL, SCREENS, allowedScreens, invitationErrorMessage, isFinalAnswer, keepSelection, loadAccess,
  resolveScreen, stillAnswered, withoutAnswered,
  type Access, type Invitation, type Screen,
} from './access'
import { CommercePanel } from './CommercePanel'
import { ConnectionsScreen, OnboardingSteps, useConnections } from './ConnectionsScreen'
import { InvitationList } from './Invitations'
import { TeamScreen } from './TeamScreen'

const PLACEHOLDER: Record<Exclude<Screen, 'equipe' | 'conexoes'>, string> = {
  avaliacoes: 'A lista de avaliações e respostas chega com a tarefa 03-04.',
  automacao: 'A configuração da automação chega com a tarefa 03-06.',
}

// FR-04: only the screens this person may use appear in the menu.
export function MainNav({ access, current }: { access: Access; current: Screen }) {
  const allowed = allowedScreens(access)
  return (
    <nav aria-label="Seções do comércio">
      <ul className="main-nav">
        {SCREENS.filter(screen => allowed.includes(screen.id)).map(screen => (
          <li key={screen.id}>
            <a href={`#/${screen.id}`} aria-current={screen.id === current ? 'page' : undefined}>
              {screen.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function Workspace({ access, hash, client }: {
  access: Access
  hash: string
  client?: SupabaseClient
}) {
  const screen = resolveScreen(hash, access)
  const label = SCREENS.find(item => item.id === screen)?.label
  // Connections are owner-only (list_channel_connections answers 42501 to others).
  const connections = useConnections(client, access.commerceId, access.role === 'owner')
  return (
    <section aria-labelledby="comercio-titulo">
      <h2 id="comercio-titulo">{access.commerceName}</h2>
      <p>Seu papel: {ROLE_LABEL[access.role]}</p>
      {screen === null ? (
        <p>Seu acesso ainda não tem permissões. Peça ao dono do comércio para liberar o que você precisa.</p>
      ) : <>
        <MainNav access={access} current={screen} />
        {screen !== 'conexoes' && connections.connections && (
          <OnboardingSteps connections={connections.connections} />
        )}
        <h3>{label}</h3>
        {screen === 'equipe'
          ? client && <TeamScreen key={access.commerceId} client={client} commerceId={access.commerceId} />
          : screen === 'conexoes'
            ? client && <ConnectionsScreen client={client} commerceId={access.commerceId} state={connections} />
            : <p>{PLACEHOLDER[screen]}</p>}
      </>}
    </section>
  )
}

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return hash
}

// 03-03: after sign-in, pending invitations come first; without a commerce, the
// owner registers one (onboarding step 1); otherwise the commerce workspace opens.
export function AppShell({ client, session }: { client: SupabaseClient; session: Session }) {
  const hash = useHash()
  const [accesses, setAccesses] = useState<Access[] | null>(null)
  const [invitations, setInvitations] = useState<Invitation[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])
  const statusRef = useRef<HTMLParagraphElement>(null)
  // Refs block a second answer before React re-renders or the reload arrives.
  const pending = useRef(false)
  const answered = useRef(new Set<string>())

  useEffect(() => {
    let active = true
    setLoadError(false)
    Promise.all([
      loadAccess(client, session.user.id),
      client.rpc('my_invitations').then(({ data, error }) => {
        // An unconfirmed e-mail has no invitations to show yet.
        if (error && error.code !== '22023') throw error
        return (data ?? []) as Invitation[]
      }),
    ]).then(([nextAccesses, nextInvitations]) => {
      if (!active) return
      setAccesses(nextAccesses)
      answered.current = stillAnswered(answered.current, nextInvitations)
      setInvitations(nextInvitations)
      // The commerce shown first stays selected until the person changes it.
      setSelected(previous => keepSelection(previous, nextAccesses))
    }).catch(() => {
      if (active) setLoadError(true)
    })
    return () => { active = false }
  }, [client, session.user.id, refreshKey])

  async function answer(invitationId: string, accept: boolean) {
    if (pending.current || answered.current.has(invitationId)) return
    pending.current = true
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client.rpc(accept ? 'accept_invitation' : 'decline_invitation',
        { p_invitation_id: invitationId })
      if (isFinalAnswer(error)) {
        answered.current.add(invitationId)
        setInvitations(list => list && withoutAnswered(list, answered.current))
      }
      setMessage(error ? invitationErrorMessage(error)
        : accept ? 'Convite aceito.' : 'Convite recusado.')
      refresh()
    } catch {
      setMessage(invitationErrorMessage({}))
    } finally {
      pending.current = false
      setBusy(false)
      // The answered button leaves the page; keep keyboard focus on the result.
      statusRef.current?.focus()
    }
  }

  if (loadError) {
    return <>
      <p>Não foi possível carregar seu acesso.</p>
      <button type="button" onClick={refresh}>Tentar novamente</button>
    </>
  }
  if (accesses === null || invitations === null) return <p>Carregando seu acesso…</p>

  const access = accesses.find(item => item.memberId === selected) ?? accesses[0]
  const pendingInvitations = withoutAnswered(invitations, answered.current)
  return <>
    {pendingInvitations.length > 0 && (
      <InvitationList invitations={pendingInvitations} busy={busy}
        onAccept={id => void answer(id, true)} onDecline={id => void answer(id, false)} />
    )}
    {accesses.length > 1 && (
      <label>Comércio
        <select value={access?.memberId} onChange={event => setSelected(event.target.value)}>
          {accesses.map(item => (
            <option key={item.memberId} value={item.memberId}>{item.commerceName}</option>
          ))}
        </select>
      </label>
    )}
    {access ? <Workspace key={access.commerceId} access={access} hash={hash} client={client} />
      : <CommercePanel client={client} session={session} onCreated={refresh} />}
    <p role="status" aria-live="polite" tabIndex={-1} ref={statusRef}>{message}</p>
  </>
}
