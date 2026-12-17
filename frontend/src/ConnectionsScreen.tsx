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
  const lock = useRef(false)
  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])
  useEffect(() => {
    if (!client || !enabled) return
    let active = true
    setLoadError(false)
    loadConnections(client, commerceId)
      .then(list => { if (active) { setConnections(list); setStale(false) } })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [client, commerceId, enabled, refreshKey])

  const connect = (connection: ChannelConnection) => {
    if (!client) return
    void connectChannel(lock, {
      setBusy, setMessage, setMembers: list => { setConnections(list); setStale(false) },
      update: change => setConnections(list => list && change(list)),
      reload: () => loadConnections(client, commerceId),
      onReloadFailed: () => setStale(true),
    }, () => client.rpc('connect_simulated_channel', connectArgs(commerceId, connection.channel)),
    connection.channel)
  }
  return { connections, loadError, stale, busy, message, refresh, connect }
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

// UC-02 / D-008: onboarding ends with the commerce; channels and automation resume from here.
export function OnboardingSteps({ connections }: { connections: ChannelConnection[] }) {
  const pending = connections.filter(connection => connection.status !== 'connected')
  if (pending.length === 0) return null
  return (
    <aside aria-labelledby="primeiros-passos" className="onboarding">
      <h2 id="primeiros-passos">Primeiros passos</h2>
      <ol>
        <li>Dados do comércio: concluído.</li>
        {connections.map(connection => (
          <li key={connection.channel}>
            Conectar {CHANNEL_LABEL[connection.channel]}: {connectionState(connection).toLowerCase()}.
          </li>
        ))}
        <li>Escolher quais avaliações entram na automação: chega com a tarefa 03-06.</li>
      </ol>
      <p><a href="#/conexoes">Continuar pelas conexões</a></p>
    </aside>
  )
}

const TONE: Record<ChannelConnection['status'], string> = {
  connected: 'ok', pending: 'neutral', disconnected: 'neutral', expired: 'alert', error: 'alert',
}

// Wireframe card per channel: name and state badge, account, dates, problem and action.
export function ConnectionList({ connections, busy, onConnect }: {
  connections: ChannelConnection[]
  busy: boolean
  onConnect: (connection: ChannelConnection) => void
}) {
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
              <h2>{label}</h2>
              <span className={`badge badge-${TONE[connection.status]}`}>{connectionState(connection)}</span>
            </div>
            {connection.status === 'disconnected'
              ? <p>Este canal ainda não está conectado.</p>
              : <dl>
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
              </dl>}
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
  </>
}

export function ConnectionsScreen({ state }: { state: ReturnType<typeof useConnections> }) {
  const { connections, loadError, stale, busy, message, refresh, connect } = state
  if (loadError && connections === null) {
    return <>
      <p>Não foi possível carregar as conexões.</p>
      <button type="button" onClick={refresh}>Tentar novamente</button>
    </>
  }
  if (connections === null) return <p>Carregando conexões…</p>
  return <>
    <ConnectionList connections={connections} busy={busy} onConnect={connect} />
    {(stale || loadError) && !busy && <p>
      {stale ? 'A conexão foi salva, mas não foi possível atualizar a lista.'
        : 'Não foi possível atualizar as conexões.'}{' '}
      <button type="button" onClick={refresh}>Consultar de novo</button>
    </p>}
    <p role="status" aria-live="polite">{message}</p>
  </>
}
