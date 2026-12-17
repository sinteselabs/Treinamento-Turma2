import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  connectArgs, connectionAction, connectionErrorMessage, connectionProblem, connectionState,
  loadConnections,
} from './connections'
import { ConnectionList, ConnectionsScreen, OnboardingProgress, OnboardingSteps, connectChannel, connectionIO, stepOf } from './ConnectionsScreen'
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
  expect(page).toContain('<h2>Google</h2><span class="badge badge-ok">Conectado em modo simulado</span>')
  expect(page).toContain('<dt>Perfil da empresa</dt><dd>Perfil de demonstração no Google</dd>')
  expect(page).toContain('<dt>Conectado em</dt>')
  expect(page).toContain('Este canal ainda não está conectado')
  expect(page).toContain('Conectar Facebook em modo simulado')
  expect(page).not.toContain('Conectar Google')
  expect(page).toContain('Somente avaliações novas, recebidas depois da conexão')
  expect(page).toContain('nenhuma resposta é publicada')
  const failing = renderToStaticMarkup(<ConnectionList busy={false} onConnect={() => {}} connections={[
    conn({ status: 'expired', connected_at: '2026-12-01T00:00:00Z', error_code: 'token_expired' })]} />)
  expect(failing).toContain('class="badge badge-alert">Autorização expirada')
  expect(failing).toContain('<p class="alert">Google: a última leitura falhou porque a autorização expirou.</p>')
  const busy = renderToStaticMarkup(<ConnectionList busy onConnect={() => {}} connections={[conn()]} />)
  expect(busy).toContain('aria-disabled="true"')
})

test('03-03 · primeiros passos retomáveis até os dois canais conectarem', () => {
  const steps = renderToStaticMarkup(<OnboardingSteps connections={[
    conn({ status: 'connected' }), conn({ channel: 'facebook' })]} />)
  // Google já conectado: a etapa atual é a 3, Conectar Facebook.
  expect(steps).toContain('Etapa 3 de 4')
  expect(steps).toContain('<li class="current" aria-current="step"><span class="step-mark" aria-hidden="true">3</span>Conectar Facebook</li>')
  expect(steps).toContain('Dados básicos<span class="visually-hidden"> (concluída)</span>')
  expect(steps).toContain('<dt>Facebook</dt><dd>Não conectado</dd>')
  expect(steps).toContain('href="#/conexoes"')
  expect(steps).toContain('<h2 id="primeiros-passos">')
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

const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r }); return { promise, resolve } }

test('03-03 · revisão #79 · releitura falha depois de conectar: estado confirmado, pede nova consulta', async () => {
  const state = { list: [conn(), conn({ channel: 'facebook' })], message: '', stale: false, busy: false }
  const io = {
    setBusy: b => { state.busy = b }, setMessage: m => { state.message = m },
    update: change => { state.list = change(state.list) }, setMembers: l => { state.list = l },
    reload: () => Promise.reject(new Error('timeout')), onReloadFailed: () => { state.stale = true },
  }
  const lock = { current: false }
  expect(await connectChannel(lock, io, async () => ({ error: null }), 'google')).toBe(true)
  expect(state.list[0]).toMatchObject({ status: 'connected', mode: 'simulated' })
  expect([state.stale, state.busy, lock.current, state.message])
    .toEqual([true, false, false, 'Google conectado em modo simulado.'])
  // A tela mostra o estado salvo, sem botão de conectar de novo, e oferece só a nova leitura.
  const page = renderToStaticMarkup(<ConnectionsScreen state={{
    connections: state.list, loadError: false, stale: true, busy: false, message: state.message,
    refresh: () => {}, connect: () => {} }} />)
  expect(page).toContain('Consultar de novo')
  expect(page).not.toContain('Conectar Google')
  expect(renderToStaticMarkup(<OnboardingSteps connections={state.list} />)).toContain('<dt>Google</dt><dd>Conectado em modo simulado</dd>')
})

test('03-03 · revisão #79 · trava compartilhada: sair e voltar da tela não gera segunda escrita', async () => {
  let calls = 0
  const rpc = deferred()
  const reload = deferred()
  const io = { setBusy: () => {}, setMessage: () => {}, update: () => {}, setMembers: () => {}, reload: () => reload.promise }
  const lock = { current: false } // vive no Workspace, não na tela remontada
  const first = connectChannel(lock, io, () => { calls += 1; return rpc.promise }, 'google')
  expect(await connectChannel(lock, io, () => { calls += 1; return rpc.promise }, 'google')).toBe(false)
  rpc.resolve({ error: null })
  await new Promise(r => setTimeout(r, 0))
  // Ainda relendo: continua travado.
  expect(await connectChannel(lock, io, () => { calls += 1; return rpc.promise }, 'google')).toBe(false)
  reload.resolve([conn({ status: 'connected' })])
  expect(await first).toBe(true)
  expect(calls).toBe(1)
})

test('03-03 · revisão #79 · falha na escrita e na releitura não diz que salvou; leitura boa limpa o erro', async () => {
  const state = { list: [conn()], stale: false, loadError: false, message: '' }
  const set = {
    setConnections: v => { state.list = typeof v === 'function' ? v(state.list) : v },
    setStale: v => { state.stale = v }, setLoadError: v => { state.loadError = v },
    setBusy: () => {}, setMessage: m => { state.message = m },
  }
  const failingRead = () => Promise.reject(new Error('rede'))
  expect(await connectChannel({ current: false }, connectionIO(set, failingRead),
    () => Promise.reject(new Error('rede')), 'google')).toBe(false)
  expect([state.stale, state.loadError, state.list[0].status]).toEqual([false, true, 'disconnected'])
  expect(state.message).toContain('Não foi possível conectar')
  // Depois, uma conexão com releitura boa tira o aviso de erro de leitura.
  expect(await connectChannel({ current: false }, connectionIO(set, async () => [conn({ status: 'connected' })]),
    async () => ({ error: null }), 'google')).toBe(true)
  expect([state.stale, state.loadError, state.list[0].status]).toEqual([false, false, 'connected'])
})

test('layout dos wireframes · primeiro acesso começa na etapa 1 de 4', () => {
  const page = renderToStaticMarkup(<OnboardingProgress done={[false, false, false, false]} />)
  expect(page.match(/aria-current="step"/g)).toHaveLength(1)
  expect(page).toContain('<li class="current" aria-current="step"><span class="step-mark" aria-hidden="true">1</span>Dados básicos</li>')
})

test('layout dos wireframes · etapa atual com Facebook conectado e Google não; tudo concluído', () => {
  const steps = renderToStaticMarkup(<OnboardingSteps connections={[conn(), conn({ channel: 'facebook', status: 'connected' })]} />)
  expect(steps).toContain('Etapa 2 de 4')
  expect(steps).toContain('aria-current="step"><span class="step-mark" aria-hidden="true">2</span>Conectar Google')
  expect(stepOf([true, true, true, true])).toBe('Etapa 4 de 4')
})
