import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import {
  ROLE_LABEL, SCREENS, allowedScreens, invitationErrorMessage, isFinalAnswer, keepSelection, loadAccess,
  resolveScreen, stillAnswered, withoutAnswered,
  type Access, type Invitation, type Screen,
} from './access'
import { AutomationScreen } from './AutomationScreen'
import { CommercePanel } from './CommercePanel'
import { ConnectionsScreen, OnboardingProgress, OnboardingSteps, useConnections } from './ConnectionsScreen'
import { InvitationList } from './Invitations'
import { ReviewsScreen } from './ReviewsScreen'
import { DemoReviews } from './DemoReviews'
import { TeamScreen } from './TeamScreen'

const PLACEHOLDER: Partial<Record<Screen, string>> = {}

// Page header from the wireframes (03-00): eyebrow, title and one line of context.
const PAGE: Record<Screen, { eyebrow: string; title: string; description: string }> = {
  avaliacoes: { eyebrow: 'Google e Facebook', title: 'Avaliações',
    description: 'Avaliações novas recebidas depois da conexão de cada canal.' },
  conexoes: { eyebrow: 'Canais de avaliação', title: 'Conexões',
    description: 'Veja o estado de cada canal e conecte ou retome quando precisar.' },
  automacao: { eyebrow: 'Configuração', title: 'Respostas automáticas',
    description: 'Defina quando a Mesa10 responde sozinha e em que tom.' },
  equipe: { eyebrow: 'Acesso do comércio', title: 'Equipe',
    description: 'Cadastre gerentes e funcionários e escolha, uma a uma, o que cada pessoa pode fazer.' },
}

// Wireframe shell: sidebar on a computer, header with tabs on a phone (styles.css).
export function AppLayout({ sidebar, children, titleId }: {
  sidebar: ReactNode
  children: ReactNode
  titleId: string
}) {
  return (
    <div className="app-layout">
      <div className="app-sidebar">
        <a className="app-logo" href="#/"><img src="/brand/mesa10-logo-dark.svg" alt="Mesa10" width={960} height={224} /></a>
        {sidebar}
      </div>
      <section className="app-content" aria-labelledby={titleId}>{children}</section>
    </div>
  )
}

export function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <header className="page-header">
      <p className="eyebrow">{eyebrow}</p>
      <h1 id="pagina-titulo">{title}</h1>
      <p>{description}</p>
    </header>
  )
}

export function AccountFooter({ email, role, onSignOut, busy }: {
  email: string
  role?: string
  onSignOut?: () => void
  busy?: boolean
}) {
  return (
    <div className="app-account">
      <span className="avatar" aria-hidden="true">{email.slice(0, 2).toUpperCase()}</span>
      <span><span className="account-email">{email}</span>{role && <span className="eyebrow">{role}</span>}</span>
      {onSignOut && <button type="button" onClick={onSignOut} disabled={busy}>Sair</button>}
    </div>
  )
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

export function Workspace({ access, hash, client, commerce, account, notices }: {
  access: Access
  hash: string
  client?: SupabaseClient
  commerce?: ReactNode
  account?: ReactNode
  notices?: ReactNode
}) {
  const screen = resolveScreen(hash, access)
  // Connections are owner-only (list_channel_connections answers 42501 to others).
  const connections = useConnections(client, access.commerceId, access.role === 'owner')
  return (
    <AppLayout titleId="pagina-titulo" sidebar={<>
      <div className="app-commerce">
        <span className="eyebrow">Comércio</span>
        {commerce ?? <strong>{access.commerceName}</strong>}
        <span>Seu papel: {ROLE_LABEL[access.role]}</span>
      </div>
      {screen !== null && <MainNav access={access} current={screen} />}
      {account}
    </>}>
      {screen === null ? <>
        <PageHeader eyebrow="Acesso" title={access.commerceName} description="Seu acesso ainda não tem permissões." />
        {notices}
        <p>Peça ao dono do comércio para liberar o que você precisa.</p>
        <DemoReviews />
      </> : <>
        <PageHeader {...PAGE[screen]} />
        {notices}
        {screen !== 'conexoes' && connections.connections && (
          <OnboardingSteps connections={connections.connections} commerceName={access.commerceName} />
        )}
        {(() => {
          const views: Partial<Record<Screen, ReactNode>> = {
            avaliacoes: client && (
              <ReviewsScreen
                key={access.commerceId}
                client={client}
                commerceId={access.commerceId}
                permissions={access.permissions}
                connections={connections.connections}
              />
            ),
            equipe: client && <TeamScreen key={access.commerceId} client={client} commerceId={access.commerceId} />,
            conexoes: <ConnectionsScreen state={connections} />,
            automacao: client && <AutomationScreen key={access.commerceId} client={client} commerceId={access.commerceId} />,
          }
          return views[screen] ?? <p>{PLACEHOLDER[screen]}</p>
        })()}
      </>}
    </AppLayout>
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
export function AppShell({ client, session, onSignOut, signingOut }: {
  client: SupabaseClient
  session: Session
  onSignOut?: () => void
  signingOut?: boolean
}) {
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
  const email = session.user.email ?? ''
  const account = <AccountFooter email={email} role={access && ROLE_LABEL[access.role]}
    onSignOut={onSignOut} busy={signingOut} />
  const notices = <>
    {pendingInvitations.length > 0 && (
      <InvitationList invitations={pendingInvitations} busy={busy}
        onAccept={id => void answer(id, true)} onDecline={id => void answer(id, false)} />
    )}
    <p role="status" aria-live="polite" tabIndex={-1} ref={statusRef}>{message}</p>
  </>
  if (!access) {
    return <AppLayout titleId="pagina-titulo" sidebar={account}>
      <PageHeader eyebrow="Demonstração" title="Avaliações"
        description="Veja como as avaliações aparecem no Mesa10, mesmo antes de configurar um comércio." />
      {notices}
      <DemoReviews />
      <div className="onboarding-body">
        <OnboardingProgress done={[false, false, false, false]} />
        <CommercePanel client={client} session={session} onCreated={refresh} />
      </div>
    </AppLayout>
  }
  const commerce = accesses.length > 1 ? (
    <select aria-label="Comércio" value={access.memberId} onChange={event => setSelected(event.target.value)}>
      {accesses.map(item => (
        <option key={item.memberId} value={item.memberId}>{item.commerceName}</option>
      ))}
    </select>
  ) : undefined
  return <Workspace key={access.commerceId} access={access} hash={hash} client={client}
    commerce={commerce} account={account} notices={notices} />
}
