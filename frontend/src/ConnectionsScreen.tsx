import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  CHANNEL_LABEL, connectArgs, connectionAction, connectionErrorMessage, connectionProblem,
  connectionState, loadConnections, type ChannelConnection,
} from './connections'
import { runTeamAction } from './team'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

// One read shared by the onboarding steps and the Connections screen (owner only).
export function useConnections(client: SupabaseClient | undefined, commerceId: string, enabled: boolean) {
  const [connections, setConnections] = useState<ChannelConnection[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])
  useEffect(() => {
    if (!client || !enabled) return
    let active = true
    setLoadError(false)
    loadConnections(client, commerceId)
      .then(list => { if (active) setConnections(list) })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [client, commerceId, enabled, refreshKey])
  return { connections, setConnections, loadError, refresh }
}

// UC-02 / D-008: onboarding ends with the commerce; channels and automation resume from here.
export function OnboardingSteps({ connections }: { connections: ChannelConnection[] }) {
  const pending = connections.filter(connection => connection.status !== 'connected')
  if (pending.length === 0) return null
  return (
    <aside aria-labelledby="primeiros-passos" className="onboarding">
      <h3 id="primeiros-passos">Primeiros passos</h3>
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

export function ConnectionList({ connections, busy, onConnect }: {
  connections: ChannelConnection[]
  busy: boolean
  onConnect: (connection: ChannelConnection) => void
}) {
  return <>
    <ul className="connection-list">
      {connections.map(connection => {
        const action = connectionAction(connection)
        const problem = connectionProblem(connection)
        return (
          <li key={connection.channel}>
            <p><strong>{CHANNEL_LABEL[connection.channel]}</strong> · {connectionState(connection)}
              {connection.external_account_name && <> · {connection.external_account_name}</>}</p>
            {connection.connected_at && connection.status === 'connected' && (
              <p>Conectado desde {DATE.format(new Date(connection.connected_at))}.</p>
            )}
            {problem && <p>{problem}</p>}
            {action && (
              <button type="button" aria-disabled={busy}
                onClick={() => { if (!busy) onConnect(connection) }}>
                {action} {CHANNEL_LABEL[connection.channel]} em modo simulado
              </button>
            )}
            {!action && connection.mode === 'real' && connection.status !== 'connected' && (
              <p>Retomar a conta real depende da integração com o canal.</p>
            )}
          </li>
        )
      })}
    </ul>
    <p>Somente avaliações novas depois da conexão entram no site.</p>
    <p>No modo simulado, as avaliações são de demonstração e nenhuma resposta é publicada no Google ou no Facebook.</p>
  </>
}

export function ConnectionsScreen({ client, commerceId, state }: {
  client: SupabaseClient
  commerceId: string
  state: ReturnType<typeof useConnections>
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const pending = useRef(false)
  const { connections, setConnections, loadError, refresh } = state

  if (loadError) {
    return <>
      <p>Não foi possível carregar as conexões.</p>
      <button type="button" onClick={refresh}>Tentar novamente</button>
    </>
  }
  if (connections === null) return <p>Carregando conexões…</p>

  const connect = (connection: ChannelConnection) => void runTeamAction<ChannelConnection>(pending, {
    setBusy, setMessage, setMembers: setConnections,
    update: change => setConnections(list => list && change(list)),
    reload: () => loadConnections(client, commerceId),
  }, {
    call: () => client.rpc('connect_simulated_channel', connectArgs(commerceId, connection.channel)),
    done: `${CHANNEL_LABEL[connection.channel]} conectado em modo simulado.`,
    errorMessage: connectionErrorMessage,
  })

  return <>
    <ConnectionList connections={connections} busy={busy} onConnect={connect} />
    <p role="status" aria-live="polite">{message}</p>
  </>
}
