import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  connectArgs, connectionAction, connectionErrorMessage, connectionProblem, connectionState,
  loadConnections,
} from './connections'
import { ConnectionList, OnboardingSteps } from './ConnectionsScreen'
import { runTeamAction } from './team'

const conn = over => ({
  channel: 'google', status: 'disconnected', mode: 'simulated', external_account_name: null,
  connected_at: null, last_sync_at: null, last_sync_status: null, error_code: null, ...over,
})

test('03-03 · 02-05/02-06 · simulado, conectado e sem conexão não se confundem', () => {
  expect(connectionState(conn({ status: 'connected' }))).toBe('Conectado em modo simulado')
  expect(connectionState(conn({ status: 'connected', mode: 'real' }))).toBe('Conectado à conta real')
  expect(connectionState(conn())).toBe('Não conectado')
  expect(connectionState(conn({ status: 'expired' }))).toBe('Autorização expirada')
  // Simulado se conecta ou retoma aqui; a conta real não é trocada por simulação.
  expect(connectionAction(conn())).toBe('Conectar')
  expect(connectionAction(conn({ status: 'pending' }))).toBe('Conectar')
  expect(connectionAction(conn({ status: 'disconnected', mode: 'real' }))).toBeNull()
  expect(connectionAction(conn({ status: 'error' }))).toBe('Retomar')
  expect(connectionAction(conn({ status: 'connected' }))).toBeNull()
  expect(connectionAction(conn({ status: 'expired', mode: 'real' }))).toBeNull()
})

test('03-03 · UC-02 · erro identifica o canal sem afirmar sincronização', () => {
  const text = connectionProblem(conn({ channel: 'facebook', status: 'error', error_code: 'rate_limited' }))
  expect(text).toContain('Facebook')
  expect(text).toContain('limitou')
  expect(text).not.toMatch(/sincroniz/i)
  expect(connectionProblem(conn({ error_code: 'algo_novo' }))).toContain('erro desconhecido')
  expect(connectionProblem(conn())).toBeNull()
})

test('03-03 · lê e conecta pelo contrato das funções', async () => {
  const calls = []
  const client = { rpc: async (name, args) => { calls.push([name, args]); return { data: [conn()], error: null } } }
  expect(await loadConnections(client, 'c1')).toEqual([conn()])
  expect(calls).toEqual([['list_channel_connections', { p_commerce_id: 'c1' }]])
  expect(connectArgs('c1', 'facebook')).toEqual({ p_commerce_id: 'c1', p_channel: 'facebook' })
  await expect(loadConnections({ rpc: async () => ({ error: { code: '42501' } }) }, 'c1'))
    .rejects.toEqual({ code: '42501' })
  expect(connectionErrorMessage({ code: '23505' })).toContain('conexão real')
  expect(connectionErrorMessage({ code: '42501' })).toContain('Somente o dono')
  expect(connectionErrorMessage({ code: '28000' })).toContain('sessão expirou')
})

test('03-03 · tela de conexões mostra estado, ação e avisos', () => {
  const page = renderToStaticMarkup(<ConnectionList busy={false} onConnect={() => {}} connections={[
    conn({ status: 'connected', external_account_name: 'Perfil de demonstração no Google',
      connected_at: '2026-12-16T20:00:00Z' }),
    conn({ channel: 'facebook' }),
  ]} />)
  expect(page).toContain('Conectado em modo simulado · Perfil de demonstração no Google')
  expect(page).toContain('Conectar Facebook em modo simulado')
  expect(page).not.toContain('Conectar Google')
  expect(page).toContain('Somente avaliações novas depois da conexão')
  expect(page).toContain('nenhuma resposta é publicada')
  const busy = renderToStaticMarkup(<ConnectionList busy onConnect={() => {}} connections={[conn()]} />)
  expect(busy).toContain('aria-disabled="true"')
})

test('03-03 · primeiros passos retomáveis até os dois canais conectarem', () => {
  const steps = renderToStaticMarkup(<OnboardingSteps connections={[
    conn({ status: 'connected' }), conn({ channel: 'facebook' })]} />)
  expect(steps).toContain('Dados do comércio: concluído')
  expect(steps).toContain('Conectar Facebook: não conectado')
  expect(steps).toContain('href="#/conexoes"')
  expect(renderToStaticMarkup(<OnboardingSteps connections={[
    conn({ status: 'connected' }), conn({ channel: 'facebook', status: 'connected' })]} />)).toBe('')
})

test('03-03 · conectar usa as mensagens das conexões e relê a lista', async () => {
  const state = { message: '', list: [conn()] }
  const io = {
    setBusy: () => {}, setMessage: m => { state.message = m },
    update: change => { state.list = change(state.list) }, setMembers: list => { state.list = list },
    reload: async () => [conn({ status: 'connected' })],
  }
  const failed = await runTeamAction({ current: false }, io, {
    call: async () => ({ error: { code: '23505' } }), done: 'ok', errorMessage: connectionErrorMessage,
  })
  expect([failed, state.message]).toEqual([false, connectionErrorMessage({ code: '23505' })])
  expect(state.list[0].status).toBe('connected')
})
