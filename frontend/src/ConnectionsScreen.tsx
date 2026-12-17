import { loadAutomationConfig } from './automation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  CHANNEL_LABEL, connectArgs, connectionAction, connectionErrorMessage, connectionProblem,
  connectionState, loadConnections, withConnected, type Channel, type ChannelConnection,
} from './connections'
import { runTeamAction, type TeamIO } from './team'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

// One read and one action state shared by the onboarding steps and the Connections
// screen (owner only). It lives in Workspace, keyed by commerce, so leaving and coming
// back to the screen keeps the lock of a pending action (review of PR #79).
export function useConnections(client: SupabaseClient | undefined, commerceId: string, enabled: boolean) {
  const [connections, setConnections] = useState<ChannelConnection[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const lock = useRef(false)
  // Each connect bumps the version, so a "Consultar de novo" read that started earlier
  // can never overwrite the list read after the write (review of PR #79).
  const version = useRef(0)
  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])
  useEffect(() => {
    if (!client || !enabled) return
    let active = true
    const started = version.current
    setLoadError(false)
    setRefreshing(true)
    loadConnections(client, commerceId)
      .then(list => { if (active && version.current === started) { setConnections(list); setStale(false) } })
      .catch(() => { if (active && version.current === started) setLoadError(true) })
      .finally(() => { if (active) setRefreshing(false) })
    return () => { active = false }
  }, [client, commerceId, enabled, refreshKey])

  const connect = (connection: ChannelConnection): Promise<boolean> => {
    if (!client || refreshing) return Promise.resolve(false)
    version.current += 1
    return connectChannel(lock, connectionIO(
      { setConnections, setStale, setLoadError, setBusy, setMessage },
      () => loadConnections(client, commerceId),
    ), () => client.rpc('connect_simulated_channel', connectArgs(commerceId, connection.channel)),
    connection.channel)
  }
  return { connections, loadError, stale, busy: busy || refreshing, message, refresh, connect }
}

type Setters = {
  setConnections: (change: ChannelConnection[] | ((list: ChannelConnection[] | null) => ChannelConnection[] | null)) => void
  setStale: (stale: boolean) => void
  setLoadError: (failed: boolean) => void
  setBusy: (busy: boolean) => void
  setMessage: (message: string) => void
}

// Exported for tests: how the action result lands in the shared connection state.
export function connectionIO(set: Setters, reload: () => Promise<ChannelConnection[]>): TeamIO<ChannelConnection> {
  return {
    setBusy: set.setBusy, setMessage: set.setMessage, reload,
    update: change => set.setConnections(list => list && change(list)),
    setMembers: list => { set.setConnections(list); set.setStale(false); set.setLoadError(false) },
    // Saved but not read back: ask for a new read. Not saved: only the read failed.
    onReloadFailed: saved => { if (saved) set.setStale(true); else set.setLoadError(true) },
  }
}

// Exported for tests: one write per lock; a failed reload keeps the confirmed state and
// asks for a new read instead of offering the write again.
export function connectChannel(lock: { current: boolean }, io: TeamIO<ChannelConnection>,
  call: () => PromiseLike<{ error: { code?: string } | null }>, channel: Channel) {
  return runTeamAction<ChannelConnection>(lock, io, {
    call,
    apply: list => withConnected(list, channel),
    done: `${CHANNEL_LABEL[channel]} conectado em modo simulado.`,
    errorMessage: connectionErrorMessage,
  })
}

// Onboarding steps from the wireframe (03-00): "Etapa N de 4", done and current marked.
const STEPS = ['Dados básicos', 'Conectar um canal', 'Escolher como responder', 'Experimentar uma avaliação']

export function OnboardingProgress({ done }: { done: boolean[] }) {
  const current = done.findIndex(step => !step)
  return (
    <ol className="steps" role="list">
      {STEPS.map((step, index) => (
        <li key={step} className={done[index] ? 'done' : index === current ? 'current' : undefined}
          aria-current={index === current ? 'step' : undefined}>
          <span className="step-mark" aria-hidden="true">{done[index] ? '✓' : index + 1}</span>
          {step}{done[index] && <span className="visually-hidden"> (concluída)</span>}
        </li>
      ))}
    </ol>
  )
}

export const stepOf = (done: boolean[]) => {
  const current = done.findIndex(step => !step)
  return `Etapa ${current === -1 ? STEPS.length : current + 1} de ${STEPS.length}`
}

// UC-02 / D-008: onboarding ends with the commerce; channels and automation resume from here.
export function OnboardingSteps({ connections, client, commerceId }: {
  connections: ChannelConnection[]
  client?: SupabaseClient
  commerceId?: string
}) {
  const connected = connections.some(c => c.status === 'connected')
  const [configured, setConfigured] = useState(false)
  useEffect(() => {
    if (!client || !commerceId || !connected) return
    let active = true
    loadAutomationConfig(client, commerceId).then(config => {
      if (active) setConfigured(config.config_status === 'ok')
    }).catch(() => { /* Mantém o atalho se a configuração estiver indisponível. */ })
    return () => { active = false }
  }, [client, commerceId, connected])
  const skipKey = 'mesa10:skip:' + commerceId
  const [skipped, setSkipped] = useState(() => {
    try { return sessionStorage.getItem(skipKey) === 'yes' } catch { return false }
  })
  function skip(value: boolean) {
    setSkipped(value)
    try { sessionStorage.setItem(skipKey, value ? 'yes' : 'no') } catch { /* Estado em memória. */ }
  }
  if (configured || !connections.length) return null
  if (skipped) return <button type="button" onClick={() => skip(false)}>Retomar primeiros passos</button>
  return <aside aria-labelledby="primeiros-passos" className="onboarding">
    <div className="onboarding-head">
      <h2 id="primeiros-passos">Primeiros passos</h2>
      <p className="eyebrow">{stepOf([true, connected, false, false])}</p>
    </div>
    <OnboardingProgress done={[true, connected, false, false]} />
    <p>{connected ? 'Um canal já é suficiente. Você pode responder pessoalmente ou configurar a automação.'
      : 'Escolha Google ou Facebook para começar a receber avaliações.'}</p>
    <div className="inline-actions">
      {connected ? <a href="#/automacao" className="action-link primary">Configurar automação</a>
        : <a href="#/conexoes" className="action-link primary">Conectar canal</a>}
      <button type="button" onClick={() => skip(true)}>Pular por agora</button>
    </div>
  </aside>
}

const TONE: Record<ChannelConnection['status'], string> = {
  connected: 'ok', pending: 'neutral', disconnected: 'neutral', expired: 'alert', error: 'alert',
}

export function ChannelIcon({ channel, className = 'channel-icon' }: { channel: Channel; className?: string }) {
  if (channel === 'google') {
    return (
      <svg className={className} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M21.35 11.1H12v3.2h5.35c-.5 2.4-2.5 3.9-5.35 3.9a6.2 6.2 0 1 1 0-12.4c1.55 0 2.95.55 4.05 1.5l2.3-2.3A9.4 9.4 0 0 0 12 2.5a9.5 9.5 0 1 0 0 19c5.5 0 9.15-3.85 9.15-9.25 0-.6-.05-1.15-.15-1.15Z" />
      </svg>
    )
  }
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M13.5 21v-7.8h2.6l.4-3h-3V8.3c0-.9.25-1.5 1.5-1.5h1.6V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.45-4 4.1v2.1H7.5v3h2.7V21h3.3Z" />
    </svg>
  )
}

// Wireframe card per channel: name and state badge, account, dates, problem and action.
export function ConnectionList({ connections, busy, onConnect }: {
  connections: ChannelConnection[]
  busy: boolean
  onConnect: (connection: ChannelConnection) => void
}) {
  const allConnected = connections.length > 0 && connections.every(connection => connection.status === 'connected')
  return <>
    <p className="notice">Somente avaliações novas, recebidas depois da conexão, entram no site.
      No modo simulado, as avaliações são de demonstração e nenhuma resposta é publicada no Google ou no Facebook.</p>
    <ul className="connection-list">
      {connections.map(connection => {
        const action = connectionAction(connection)
        const problem = connectionProblem(connection)
        const label = CHANNEL_LABEL[connection.channel]
        return (
          <li key={connection.channel}>
            <div className="card-head">
              <ChannelIcon channel={connection.channel} />
              <h2>{label}</h2><span className={`badge badge-${TONE[connection.status]}`}>{connectionState(connection)}</span>
            </div>
            {connection.status === 'disconnected'
              ? <p className="muted">Este canal ainda não está conectado.</p>
              : <>
                {connection.status === 'connected' && (
                  <p className="muted">
                    {connection.mode === 'simulated'
                      ? 'Recebendo avaliações novas de demonstração. Nenhuma resposta é publicada externamente.'
                      : 'Canal conectado e pronto para acompanhar novas avaliações.'}
                  </p>
                )}
                <dl className="connection-meta">
                  {connection.external_account_name && <>
                    <dt>{connection.channel === 'google' ? 'Perfil da empresa' : 'Página'}</dt>
                    <dd>{connection.external_account_name}</dd>
                  </>}
                  {connection.last_sync_at && <>
                    <dt>Última leitura</dt>
                    <dd>{DATE.format(new Date(connection.last_sync_at))}{connection.last_sync_status === 'error' && ' · falhou'}</dd>
                  </>}
                  {connection.connected_at && <>
                    <dt>Conectado em</dt>
                    <dd>{DATE.format(new Date(connection.connected_at))}</dd>
                  </>}
                </dl>
              </>}
            {problem && <p className="alert">{problem}</p>}
            {action && (
              <button type="button" aria-disabled={busy}
                onClick={() => { if (!busy) onConnect(connection) }}>
                {action} {label} em modo simulado
              </button>
            )}
            {connection.mode === 'real' && connection.status !== 'connected' && (
              <p>Reconectar a conta real depende da integração com o canal.</p>
            )}
          </li>
        )
      })}
    </ul>
    {allConnected && (
      <div className="empty-card">
        <h2>Canais conectados</h2>
        <p>Os dois canais já estão conectados. Próximo passo: escolher quais avaliações entram nas respostas automáticas ou acompanhar a lista.</p>
        <div className="inline-actions">
          <a href="#/automacao" className="action-link primary">Configurar respostas automáticas</a>
          <a href="#/avaliacoes" className="action-link">Ver avaliações</a>
        </div>
      </div>
    )}
  </>
}

export function ConnectionsScreen({ state }: { state: ReturnType<typeof useConnections> }) {
  const { connections, loadError, stale, busy, message, refresh, connect } = state
  // The connect button leaves the page once the channel connects; keep focus on the result.
  const statusRef = useRef<HTMLParagraphElement>(null)
  if (loadError && connections === null) {
    return <>
      <p>Não foi possível carregar as conexões.</p>
      <button type="button" onClick={refresh}>Tentar novamente</button>
    </>
  }
  if (connections === null) return <p>Carregando conexões…</p>
  return <>
    <ConnectionList connections={connections} busy={busy}
      onConnect={connection => void connect(connection).then(() => statusRef.current?.focus())} />
    <div className="inline-actions">
      {connections.some(c => c.status === 'connected') &&
        <a className="action-link primary" href="#/automacao">Escolher como responder</a>}
      <a className="action-link" href="#/avaliacoes">Ir para avaliações</a>
    </div>
    {(stale || loadError) && !busy && <p>
      {stale ? 'A conexão foi salva, mas não foi possível atualizar a lista.'
        : 'Não foi possível atualizar as conexões.'}{' '}
      <button type="button" onClick={refresh}>Consultar de novo</button>
    </p>}
    <p role="status" aria-live="polite" tabIndex={-1} ref={statusRef}>{message}</p>
  </>
}
