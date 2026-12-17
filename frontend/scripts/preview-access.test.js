import { expect, test, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { fixtureSql, requirePreview, run, runCli, url } from './preview-access.mjs'

// Nenhum acesso à rede, ao arquivo de ambiente ou à CLI nesta suíte.
function simulation(fault) {
  const users = []
  const removed = []
  const statements = []
  let expired = false
  const wait = vi.fn(async () => {
    if (fault === 'interrupt') throw Error('interrompido')
    expired = true
  })
  const sql = async text => {
    statements.push(text)
    if (fault === 'cleanup' && text.includes('delete from') && text.includes(users[0].marker)) throw Error('cleanup')
    if (fault === 'seed' && text.includes('insert into')) throw Error('seed')
  }
  const fetch = async (input, init) => {
    const { pathname, searchParams } = new URL(input)
    const path = pathname.split('/').pop()
    const data = JSON.parse(init.body || '{}')
    const headers = new Headers(init.headers)
    const token = headers.get('Authorization')?.split(' ')[1]
    const ok = (body, status = 200) => Response.json(body, { status })
    const deny = () => ok({ code: '42501', message: 'denied' }, 403)
    if (pathname.includes('/admin/users')) {
      expect(headers.get('apikey')).toBe('admin')
      if (init.method === 'GET') return ok(users.find(u => u.id === path))
      if (init.method === 'DELETE') {
        removed.push(path)
        return ok(users.find(u => u.id === path))
      }
      const user = { id: randomUUID(), email: data.email, commerce: randomUUID(), marker: data.email.slice(7,43) }
      users.push(user)
      return ok(user)
    }
    expect(headers.get('apikey')).toBe('public')
    if (path === 'token') {
      const user = users.find(u => u.email === data.email || u.id === data.refresh_token)
      if (!user) return Response.json({ code: 'refresh_token_not_found', message: 'revoked' }, { status: 400, headers: { 'x-supabase-api-version': '2024-01-01' } })
      return ok({ user, access_token: user.id, expires_in: 3600, token_type: 'bearer',
        refresh_token: data.email ? user.id : 'renewed-' + user.id })
    }
    const current = users.find(u => u.id === token)
    if (path === 'logout') return ok({})
    if (path === 'user') return expired && fault !== 'expiry' ? ok({ message: 'expired' }, 401) : ok(current)
    if (path === 'create_commerce') return ok(current.commerce)
    if (path === 'list_channel_connections') {
      return data.p_commerce_id === current.commerce ? ok([{ channel: 'google' }]) : deny()
    }
    if (!current) return deny()
    const id = searchParams.get('id').slice(3)
    if (init.method === 'PATCH') return fault === 'write' ? ok([{ id }]) : deny()
    const own = id === current.commerce || id === current.marker
    const leak = fault === 'reverse' && current === users[1]
    return ok(own || leak ? [{ id }] : [])
  }
  return { users, removed, statements, wait, execute: saveAccounts => run({ saveAccounts,
    publicKey: 'public', adminKey: 'admin', sql, fetch, wait, report: vi.fn(),
  }) }
}

test('T-019 · só permite a prévia exata com confirmação explícita', () => {
  const env = { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    SUPABASE_SECRET_KEY: 'sb_secret_test' }
  expect(() => requirePreview([], env)).toThrow()
  expect(requirePreview(['--confirm-preview'], env)).toBe(false)
  expect(requirePreview(['--confirm-preview', '--keep-accounts'], env)).toBe(true)
  expect(() => requirePreview(['--confirm-preview', '--keep'], env)).toThrow()
  expect(() => requirePreview(['--confirm-preview'], { ...env, VITE_SUPABASE_URL: url + '.invalid' })).toThrow()
  expect(() => fixtureSql({ id: randomUUID(), marker: "x'" }, true)).toThrow()
})

test('T-019 · sessões independentes, renovação, logout, vencimento e limpeza', async () => {
  const s = simulation()
  await s.execute()
  expect(s.wait).toHaveBeenCalledOnce()
  expect(s.removed).toEqual(s.users.map(u => u.id))
  expect(s.statements).toHaveLength(4)
})

test.each(['reverse', 'write', 'expiry', 'seed', 'interrupt'])('T-029 · falha em %s limpa somente os dados do teste', async fault => {
  const s = simulation(fault)
  await expect(s.execute()).rejects.toThrow({
    reverse: 'Leitura cruzada', write: 'Escrita cruzada', expiry: 'Token vencido', seed: 'seed', interrupt: 'interrompido',
  }[fault])
  expect(s.users).toHaveLength(fault === 'seed' ? 1 : 2)
  expect(s.removed).toEqual(s.users.map(u => u.id))
  for (const u of s.users) {
    expect(s.statements.some(q => q.includes('delete from') && q.includes(u.marker) && q.includes(u.id))).toBe(true)
  }
})

test('T-029 · falha na limpeza preserva a conta afetada e limpa a outra', async () => {
  const s = simulation('cleanup')
  await expect(s.execute()).rejects.toThrow('Limpeza incompleta')
  expect(s.removed).toEqual([s.users[1].id])
})

test.each([undefined, 'reverse'])('T-019 · mantém contas e dados mesmo com falha (%s)', async fault => {
  const s = simulation(fault)
  const save = vi.fn()
  if (fault) await expect(s.execute(save)).rejects.toThrow('Leitura cruzada')
  else await s.execute(save)
  expect(save).toHaveBeenCalledOnce()
  const accounts = save.mock.calls[0][0]
  expect(accounts.map(a => a.email)).toEqual(s.users.map(u => u.email))
  expect(accounts[0].password).not.toEqual(accounts[1].password)
  expect(s.removed).toEqual([])
  expect(s.statements).toHaveLength(2)
  expect(s.statements.every(q => !q.includes('delete from'))).toBe(true)
})

test('T-019 · falha ao reservar as credenciais impede qualquer criação', async () => {
  const s = simulation()
  await expect(s.execute(() => { throw Error('arquivo existente') })).rejects.toThrow('arquivo existente')
  expect(s.users).toEqual([])
  expect(s.statements).toEqual([])
})

test('T-019 · inicia a CLI local sem wrapper .cmd e mantém SQL em um argumento', () => {
  // A entrada JS real da CLI delega ao Node no lugar do binário de banco.
  vi.stubEnv('SUPABASE_CLI_BINARY_OVERRIDE', process.execPath)
  vi.stubEnv('SUPABASE_SECRET_KEY', 'sentinela')
  const sql = "select 'A & B';\nselect '$test$';"
  try {
    const output = runCli(['-p', 'JSON.stringify([process.argv.slice(1), !!process.env.SUPABASE_SECRET_KEY])', sql])
    expect(JSON.parse(output)).toEqual([[sql], false])
  } finally {
    vi.unstubAllEnvs()
  }
})
