import type { SupabaseClient } from '@supabase/supabase-js'

// 03-03 · UC-02 / D-008: connection state as list_channel_connections returns it (#65).
export type Channel = 'google' | 'facebook'
export type ChannelConnection = {
  channel: Channel
  status: 'pending' | 'connected' | 'expired' | 'error' | 'disconnected'
  mode: 'simulated' | 'real'
  external_account_name: string | null
  connected_at: string | null
  last_sync_at: string | null
  last_sync_status: 'ok' | 'error' | null
  error_code: string | null
}

export const CHANNEL_LABEL: Record<Channel, string> = { google: 'Google', facebook: 'Facebook' }

export async function loadConnections(client: SupabaseClient, commerceId: string): Promise<ChannelConnection[]> {
  const { data, error } = await client.rpc('list_channel_connections', { p_commerce_id: commerceId })
  if (error) throw error
  return (data ?? []) as ChannelConnection[]
}

export const connectArgs = (commerceId: string, channel: Channel) =>
  ({ p_commerce_id: commerceId, p_channel: channel })

// Confirmed by the server: show it before the reload, so no "Conectar" is offered again.
export const withConnected = (list: ChannelConnection[], channel: Channel) =>
  list.map(connection => connection.channel === channel
    ? { ...connection, status: 'connected' as const, mode: 'simulated' as const, error_code: null }
    : connection)

// 02-05 / 02-06: "simulado", "conectado" and "publicado externamente" never look the same.
export function connectionState(connection: ChannelConnection): string {
  const simulated = connection.mode === 'simulated'
  switch (connection.status) {
    case 'connected': return simulated ? 'Conectado em modo simulado' : 'Conectado à conta real'
    case 'pending': return 'Conexão pendente'
    case 'expired': return 'Autorização expirada'
    case 'error': return 'Conexão com erro'
    default: return 'Não conectado'
  }
}

// Simulated connections are made and resumed here; a real one depends on the channel integration.
// connect_simulated_channel never replaces a real connection (23505), so no button for one.
export function connectionAction(connection: ChannelConnection): 'Conectar' | 'Retomar' | null {
  if (connection.mode === 'real') return null
  if (connection.status === 'connected') return null
  return connection.status === 'disconnected' || connection.status === 'pending' ? 'Conectar' : 'Retomar'
}

const SYNC_ERROR: Record<string, string> = {
  token_expired: 'a autorização expirou',
  invalid_token: 'a autorização não é mais válida',
  insufficient_scope: 'faltam permissões na conta',
  rate_limited: 'o canal limitou as leituras por enquanto',
  timeout: 'o canal não respondeu a tempo',
}

// Names the affected channel without claiming that reviews were synchronized.
export function connectionProblem(connection: ChannelConnection): string | null {
  if (!connection.error_code) return null
  const reason = SYNC_ERROR[connection.error_code] ?? 'houve um erro desconhecido'
  return `${CHANNEL_LABEL[connection.channel]}: a última leitura falhou porque ${reason}.`
}

export function connectionErrorMessage(error: { code?: string }): string {
  if (error.code === '42501') return 'Somente o dono do comércio pode conectar os canais.'
  if (error.code === '23505') return 'Este canal já tem uma conexão real; ela não foi alterada.'
  if (error.code === '22023') return 'Canal inválido.'
  if (error.code === '28000') return 'Sua sessão expirou. Entre novamente.'
  return 'Não foi possível conectar o canal. Tente novamente.'
}
