// 03-01 · T-019/T-028/T-029. Só o executor explícito pode acessar a prévia.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'

export const project = 'luopzvbadrgtnpbgtgdu'
export const url = `https://${project}.supabase.co`

// O npm usa supabase.cmd no Windows. Execute a entrada JS local sem shell.
export function runCli(args) {
  const cli = createRequire(import.meta.url).resolve('supabase/dist/supabase.js')
  const env = { ...process.env }
  delete env.SUPABASE_SECRET_KEY
  return execFileSync(process.execPath, [cli, ...args], {
    stdio: 'pipe', env, timeout: 60000, encoding: 'utf8',
  })
}

export class PreviewError extends Error {}

function check(ok, label) {
  if (!ok) throw new PreviewError(label)
}

export function requirePreview(args, env) {
  check(args[0] === '--confirm-preview' && (args.length === 1 || (args.length === 2 && args[1] === '--keep-accounts')), 'Falta confirmação explícita da prévia')
  check(env.VITE_SUPABASE_URL === url, 'Destino diferente de mesa10-preview')
  check(env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_'), 'Chave pública ausente')
  check(env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'), 'Chave administrativa ausente')
  return args[1] === '--keep-accounts'
}

// O marcador e o dono devem coincidir inclusive quando a RPC criou o comércio
// mas a resposta se perdeu. Um vínculo inesperado interrompe a transação.
export function fixtureSql({ id, marker }, cleanup) {
  check([id, marker].every(v => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)),
    'Identificador de teste inválido')
  return `do $test$
  declare c text; m text;
  begin
    select co.id, me.id into c, m
      from public.commerces co join public.members me on me.commerce_id = co.id
      where co.name = 'T-019-${marker}' and me.auth_user_id = '${id}' and me.role = 'owner'
        and me.email = 'mesa10-${marker}@example.com' for update;
    ${cleanup ? `
    if c is null then return; end if;
    delete from public.reviews where commerce_id = c and id = '${marker}' and external_review_id = '${marker}';
    delete from public.channel_connections where commerce_id = c and id = '${marker}' and mode = 'simulated';
    delete from public.automation_configs where commerce_id = c;
    delete from public.member_permissions where commerce_id = c and member_id = m;
    delete from public.members where commerce_id = c and id = m;
    delete from public.commerces where id = c;` : `
    if c is null then raise exception 'Comércio temporário ausente'; end if;
    insert into public.channel_connections(id, commerce_id, channel, mode)
      values ('${marker}', c, 'google', 'simulated');
    insert into public.reviews(id, commerce_id, channel_connection_id, channel, external_review_id)
      values ('${marker}', c, '${marker}', 'google', '${marker}');`}
  end $test$;`
}

async function verifyAccess(own, other) {
  const { client } = own
  for (const [table, field, column] of [['commerces', 'commerce', 'name'], ['reviews', 'marker', 'review_text']]) {
    const mine = await client.from(table).select('id').eq('id', own[field])
    check(!mine.error && mine.data.length === 1 && mine.data[0].id === own[field], 'Leitura própria')
    const theirs = await client.from(table).select('id').eq('id', other[field])
    check(!theirs.error && theirs.data.length === 0, 'Leitura cruzada')
    const write = await client.from(table).update({ [column]: 'T-019-' + other.marker })
      .eq('id', other[field]).select('id')
    check(write.error?.code === '42501' || (!write.error && write.data.length === 0), 'Escrita cruzada')
  }
  const ownChannels = await client.rpc('list_channel_connections', { p_commerce_id: own.commerce })
  check(!ownChannels.error && ownChannels.data.some(row => row.channel === 'google'), 'RPC própria')
  const rpc = await client.rpc('list_channel_connections', { p_commerce_id: other.commerce })
  check(rpc.error?.code === '42501', 'RPC cruzada')
}

export async function run({ publicKey, adminKey, sql, fetch, report = console.log, wait = sleep, signal, saveAccounts }) {
  check(typeof fetch === 'function', 'Transporte HTTP ausente')
  const options = { global: { fetch }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  const admin = createClient(url, adminKey, options).auth.admin
  const accounts = ['A', 'B'].map(side => {
    const marker = randomUUID()
    return { side, marker, email: `mesa10-${marker}@example.com`, password: randomUUID() + 'aA1!' }
  })
  // Reserve o arquivo antes da primeira escrita remota, inclusive para recuperação de falhas.
  if (saveAccounts) await saveAccounts(accounts)
  const people = []
  try {
    for (const { side, marker, email, password } of accounts) {
      signal?.throwIfAborted()
      report('Marcador sintético ' + side + ' ' + marker)
      const credentials = { email, password }
      const created = await admin.createUser({ ...credentials, email_confirm: true })
      check(!created.error && created.data.user?.email === credentials.email, 'Criação da conta ' + side)
      const person = { id: created.data.user.id, marker }
      people.push(person)
      // Todas as provas de autorização usam a chave publicável e a sessão da própria conta.
      const client = createClient(url, publicKey, options)
      const login = await client.auth.signInWithPassword(credentials)
      check(!login.error && login.data.user?.id === person.id, 'Login ' + side)
      const renewal = await client.auth.refreshSession()
      const session = renewal.data.session
      check(!renewal.error && session?.user.id === person.id &&
        session.refresh_token !== login.data.session.refresh_token, 'Renovação ' + side)
      const commerce = await client.rpc('create_commerce', {
        p_commerce_name: 'T-019-' + marker, p_owner_name: 'Teste ' + side,
      })
      check(!commerce.error && commerce.data, 'Cadastro do comércio ' + side)
      Object.assign(person, { client, commerce: commerce.data, session })
      await sql(fixtureSql(person, false))
      report('Login, renovação e cadastro ' + side + ' OK')
    }
    const [a, b] = people
    check(a.id !== b.id && a.commerce !== b.commerce, 'Contas ou comércios repetidos')
    await verifyAccess(a, b)
    await verifyAccess(b, a)
    report('Isolamento nos dois sentidos OK')
    const logout = await a.client.auth.signOut({ scope: 'local' })
    const signedOut = await a.client.auth.getSession()
    check(!logout.error && !signedOut.error && signedOut.data.session === null, 'Logout')
    const after = await a.client.from('commerces').select('id').eq('id', a.commerce)
    check(after.error?.code === '42501' || (!after.error && after.data.length === 0), 'Acesso após logout')
    const revoked = await a.client.auth.refreshSession({ refresh_token: a.session.refresh_token })
    check([400, 401].includes(revoked.error?.status) &&
      ['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'invalid_grant'].includes(revoked.error.code), 'Renovação após logout')
    report('Logout OK. Aguardando vencimento real da sessão B sem renovação.')
    const token = b.session.access_token
    check((await b.client.auth.getUser(token)).data.user?.id === b.id, 'Token inicial')
    const delay = b.session.expires_at * 1000 - Date.now() + 65000
    check(Number.isFinite(delay) && delay > 0 && delay < 2147483647, 'Prazo inválido')
    report('Espera prevista em minutos: ' + Math.ceil(delay / 60000))
    await wait(delay, undefined, { signal })
    const expired = await b.client.auth.getUser(token)
    check([401, 403].includes(expired.error?.status), 'Token vencido não recusado')
    report('Expiração OK')
  } finally {
    let failed = false
    for (const person of people) {
      if (saveAccounts) {
        // Encerra somente a sessão deste teste, sem apagar a conta ou outros logins.
        try {
          if (person.client) await person.client.auth.signOut({ scope: 'local' })
        } catch { report('Não foi possível confirmar a saída local') }
        continue
      }
      try {
        await sql(fixtureSql(person, true))
        const result = await admin.deleteUser(person.id)
        check(!result.error, 'Remoção da conta')
      } catch {
        failed = true
        report('Verificar limpeza do marcador sintético ' + person.marker)
      }
    }
    check(!failed, 'Limpeza incompleta')
    if (people.length) report(saveAccounts ? 'Contas de teste mantidas' : 'Limpeza concluída')
  }
}
