import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import {
  ROLE_LABEL, SCREENS, allowedScreens, invitationErrorMessage, isFinalAnswer, keepSelection, loadAccess,
  resolveScreen, stillAnswered, withoutAnswered,
  type Access, type Invitation, type Screen,
} from './access'
import { AccountScreen } from './AccountScreen'
import { AutomationScreen } from './AutomationScreen'
import { CommercePanel } from './CommercePanel'
import { CommerceSettingsScreen } from './CommerceSettingsScreen'
import { CHANNEL_LABEL, connectionState, type ChannelConnection } from './connections'
import { ConnectionsScreen, OnboardingSteps, useConnections } from './ConnectionsScreen'
import { InvitationList } from './Invitations'
import { ReviewsScreen } from './ReviewsScreen'
import { DemoReviews } from './DemoReviews'
import { TeamScreen } from './TeamScreen'
import { BrandLogo, ThemeToggle } from './ThemeToggle'

type UtilityScreen = 'conta' | 'empresa'

function resolveUtilityScreen(hash: string): UtilityScreen | null {
  const route = hash.replace(/^#\/?/, '')
  if (route === 'conta' || route === 'empresa') return route
  return null
}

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

const NAV_ICON_PATHS: Record<Screen, string> = {
  avaliacoes: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8l-4 3V6a1 1 0 0 1 1-1Z',
  conexoes: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  automacao: 'M12 3v3m0 12v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M3 12h3m12 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12',
  equipe: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.87m-4-12a4 4 0 0 1 0 7.75',
}

function NavIcon({ screen }: { screen: Screen }) {
  return (
    <svg className="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={NAV_ICON_PATHS[screen]} />
    </svg>
  )
}

function ReviewsPlaceholder({ access, connections }: { access: Access; connections: ChannelConnection[] | null }) {
  const isOwner = access.role === 'owner'
  const allConnected = Boolean(connections && connections.length > 0 && connections.every(c => c.status === 'connected'))
  return (
    <section className="reviews-placeholder" aria-label="Estado das avaliações">
      <h2>{allConnected ? 'Canais prontos para receber avaliações novas' : 'Nenhuma avaliação recebida ainda'}</h2>
      <p>
        {allConnected
          ? 'Seus canais já estão conectados. As avaliações novas e sugestões de resposta da IA aparecerão nesta lista assim que o painel de leitura estiver disponível.'
          : 'Somente avaliações novas recebidas após a conexão aparecem aqui. Enquanto a lista de avaliações está em preparação, você já pode conectar os canais e ajustar as regras de automação.'}
      </p>
      {connections && connections.length > 0 && (
        <div className="reviews-channels">
          {connections.map(connection => (
            <span key={connection.channel} className={`badge ${connection.status === 'connected' ? 'badge-ok' : 'badge-neutral'}`}>
              {CHANNEL_LABEL[connection.channel]}: {connectionState(connection)}
            </span>
          ))}
        </div>
      )}
      <div className="inline-actions">
        {isOwner && (
          <a href="#/conexoes" className={allConnected ? 'action-link' : 'action-link primary'}>
            {allConnected ? 'Ver conexões' : 'Conectar canais'}
          </a>
        )}
        {access.permissions.configure_automation && (
          <a href="#/automacao" className={isOwner && !allConnected ? 'action-link' : 'action-link primary'}>
            Configurar respostas automáticas
          </a>
        )}
      </div>
    </section>
  )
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
        <div className="app-sidebar-top">
          <a className="app-logo" href="#/"><BrandLogo /></a>
          <ThemeToggle compact />
        </div>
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

export function AccountFooter({ email, role, onSignOut, busy, accountActive }: {
  email: string
  role?: string
  onSignOut?: () => void
  busy?: boolean
  accountActive?: boolean
}) {
  return (
    <div className="app-account">
      <span className="avatar" aria-hidden="true">{email.slice(0, 2).toUpperCase()}</span>
      <span><span className="account-email">{email}</span>{role && <span className="eyebrow">{role}</span>}</span>
      <div className="app-account-actions">
        <a href="#/conta" className="account-link" aria-current={accountActive ? 'page' : undefined}>
          Minha conta
        </a>
        {onSignOut && <button type="button" onClick={onSignOut} disabled={busy}>Sair</button>}
      </div>
    </div>
  )
}

// FR-04: only the screens this person may use appear in the menu.
export function MainNav({ access, current, pending }: { pending?: number; access: Access; current: Screen | null }) {
  const allowed = allowedScreens(access)
  const link = (id: Screen, short: string) => allowed.includes(id) && (
    <li>
      <a href={`#/${id}`} aria-current={id === current ? 'page' : undefined}>
        <NavIcon screen={id} />
        <span className="long-label">{SCREENS.find(screen => screen.id === id)?.label}
          {id === 'avaliacoes' && Boolean(pending) && <span className="badge badge-neutral"> {pending} pendentes</span>}
        </span>
        <span className="short-label">{short}</span>
      </a>
    </li>
  )
  return <nav aria-label="Seções do comércio">
    <ul className="main-nav">
      <li className="eyebrow long-label">Principal</li>
      {link('avaliacoes', 'Avaliações')}
      {link('automacao', 'Automação')}
      {allowed.includes('conexoes') && <li className="eyebrow long-label">Gerenciamento</li>}
      {link('conexoes', 'Conexões')}
      {allowed.includes('equipe') && <li className="long-label">
        <a href="#/equipe" aria-current={current === 'equipe' ? 'page' : undefined}><NavIcon screen="equipe" />Equipe</a>
      </li>}
    </ul>
  </nav>
}

export function Workspace({ access, hash, client, session, onRenamed, accesses, onSelectCommerce, commerce, account, notices }: {
  access: Access
  hash: string
  client?: SupabaseClient
  session?: Session
  onRenamed?: () => void
  accesses?: Access[]
  onSelectCommerce?: (memberId: string) => void
  commerce?: ReactNode
  account?: ReactNode
  notices?: ReactNode
}) {
  const [pending, setPending] = useState<number>()
  const utility = resolveUtilityScreen(hash)
  const screen = resolveScreen(hash, access)
  // Connections are owner-only (list_channel_connections answers 42501 to others).
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [hash])
  const connections = useConnections(client, access.commerceId, access.role === 'owner')
  return (
    <AppLayout titleId="pagina-titulo" sidebar={<>
      <div className="app-commerce">
        <span className="eyebrow">Comércio</span>
        {commerce ?? <strong>{access.commerceName}</strong>}
        <span>Seu papel: {ROLE_LABEL[access.role]}</span>
      </div>
      <div className="nav-dock">
        {screen !== null && <MainNav pending={pending} access={access} current={utility ? null : screen} />}
        <div className="nav-extra" key={hash}>
          <details>
            <summary>Mais</summary>
            <div className="more-items" onClick={e => {
              if ((e.target as Element).closest('a,button')) e.currentTarget.closest('details')?.removeAttribute('open')
            }}>
              {allowedScreens(access).includes('equipe') && <a href="#/equipe">Equipe</a>}
              <a href="#/empresa">Empresa e dados</a>
              {account}
            </div>
          </details>
        </div>
      </div>
      <a href="#/empresa" className="commerce-settings-link long-label" aria-current={utility === 'empresa' ? 'page' : undefined}>
        Empresa e dados
      </a>
      <div className="long-label desktop-account">{account}</div>
    </>}>
      {utility === 'conta' && client && session ? (
        <>
          <PageHeader
            eyebrow="Conta pessoal"
            title="Minha conta"
            description="Gerencie seus dados de acesso, segurança e preferências de exibição."
          />
          {notices}
          <AccountScreen
            client={client}
            session={session}
            accesses={accesses ?? [access]}
            activeMemberId={access.memberId}
            onSelectCommerce={onSelectCommerce ?? (() => {})}
          />
        </>
      ) : utility === 'empresa' ? (
        <>
          <PageHeader
            eyebrow="Estabelecimento"
            title="Empresa e dados"
            description="Dados cadastrais do comércio, canais conectados e regras de privacidade e retenção."
          />
          {notices}
          <CommerceSettingsScreen onRenamed={onRenamed} client={client} access={access} connections={connections.connections} />
        </>
      ) : screen === null ? <>
        <PageHeader eyebrow="Acesso" title={access.commerceName} description="Seu acesso ainda não tem permissões." />
        {notices}
        <p>Peça ao dono do comércio para liberar o que você precisa.</p>
        <DemoReviews />
      </> : <>
        <PageHeader {...PAGE[screen]} />
        {notices}
        {screen === 'avaliacoes' && connections.connections && (
          <OnboardingSteps connections={connections.connections} client={client} commerceId={access.commerceId} />
        )}
        {(() => {
          const views: Partial<Record<Screen, ReactNode>> = {
            avaliacoes: client ? (
              <ReviewsScreen
                key={access.commerceId}
                client={client}
                commerceId={access.commerceId}
                onPending={setPending}
                permissions={access.permissions}
                connections={connections.connections}
              />
            ) : (
              <ReviewsPlaceholder access={access} connections={connections.connections} />
            ),
            equipe: client && <TeamScreen key={access.commerceId} client={client} commerceId={access.commerceId} />,
            conexoes: <ConnectionsScreen state={connections} />,
            automacao: client && <AutomationScreen key={access.commerceId} client={client} commerceId={access.commerceId} />,
          }
          return views[screen]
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
  const utility = resolveUtilityScreen(hash)
  const account = <AccountFooter email={email} role={access && ROLE_LABEL[access.role]}
    onSignOut={onSignOut} busy={signingOut} accountActive={utility === 'conta'} />
  const notices = <>
    {pendingInvitations.length > 0 && (
      <InvitationList invitations={pendingInvitations} busy={busy}
        onAccept={id => void answer(id, true)} onDecline={id => void answer(id, false)} />
    )}
    <p role="status" aria-live="polite" tabIndex={-1} ref={statusRef}>{message}</p>
  </>
  if (!access) {
    const emailUnconfirmed = session.user.email_confirmed_at === null && session.user.confirmed_at == null
    const goToConnections = () => {
      window.location.hash = '#/conexoes'
      refresh()
    }
    return (
      <div className="onboarding-shell">
        <header className="onboarding-topbar">
          <a className="app-logo" href="#/"><BrandLogo /></a>
          <div className="onboarding-topbar-actions">
            {email && <span className="muted">{email}</span>}
            <ThemeToggle />
            {onSignOut && (
              <button type="button" className="button-outline" onClick={onSignOut} disabled={signingOut}>
                Sair
              </button>
            )}
          </div>
        </header>
        <section className="onboarding-main" aria-labelledby="pagina-titulo">
          <PageHeader
            eyebrow="Primeiros passos"
            title={pendingInvitations.length > 0 ? 'Você tem convites de equipe' : 'Bem-vindo ao Mesa10'}
            description={pendingInvitations.length > 0
              ? 'Aceite um convite abaixo para acessar o comércio, ou cadastre o seu próprio estabelecimento.'
              : 'Esta conta ainda não faz parte de nenhum comércio. Cadastre o seu ou aguarde o convite do dono.'}
          />
          {emailUnconfirmed && (
            <div className="notice">
              Confirme seu e-mail ({email}) pelo link enviado antes de cadastrar um comércio ou aceitar convites.{' '}
              <button type="button" className="button-outline" onClick={refresh}>Já confirmei, atualizar</button>
            </div>
          )}
          {notices}
          <div className="onboarding-grid">
            <CommercePanel client={client} session={session} onCreated={goToConnections} />
            <aside className="onboarding-card" aria-label="Acesso por convite">
              <h2>Fui convidado para uma equipe</h2>
              <p>
                {pendingInvitations.length > 0
                  ? 'Aceite o convite ao lado ou acima para entrar diretamente no comércio.'
                  : `Nenhum convite pendente para ${email || 'este e-mail'}. Peça ao dono do comércio para enviar o convite para este endereço.`}
              </p>
              <div className="inline-actions">
                <button type="button" className="button-outline" onClick={refresh}>
                  Verificar convites
                </button>
              </div>
            </aside>
          </div>
          <DemoReviews />
        </section>
      </div>
    )
  }
  const commerce = accesses.length > 1 ? (
    <select aria-label="Comércio" value={access.memberId} onChange={event => setSelected(event.target.value)}>
      {accesses.map(item => (
        <option key={item.memberId} value={item.memberId}>{item.commerceName}</option>
      ))}
    </select>
  ) : undefined
  return <Workspace key={access.commerceId} access={access} hash={hash} client={client}
    session={session} onRenamed={refresh} accesses={accesses} onSelectCommerce={setSelected}
    commerce={commerce} account={account} notices={notices} />
}
