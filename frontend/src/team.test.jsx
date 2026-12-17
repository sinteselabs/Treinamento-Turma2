import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  afterInvite, initials, enabledArgs, inviteArgs, loadTeam, permissionArgs, runTeamAction, teamErrorMessage,
  withPermission,
} from './team'
import { TeamList } from './TeamScreen'

const all = value => ({
  view_reviews: value, write_responses: value, publish_responses: value,
  edit_responses: value, delete_responses: value, configure_automation: value,
})
const member = (over) => ({
  id: 'm2', name: 'Ana', email: 'ana@exemplo.test', role: 'staff', status: 'active',
  permissions: { ...all(false), view_reviews: true }, ...over,
})
const list = members => renderToStaticMarkup(
  <TeamList members={members} busy={false} onToggle={() => {}} onEnable={() => {}} />)

test('03-03 · FR-03 · cada pessoa tem as seis permissões separadas, com nome acessível', () => {
  const page = list([member()])
  expect(page).toContain('<legend>Permissões de Ana</legend>')
  // Cada permissão com a descrição do wireframe.
  expect(page).toContain('Pedir sugestão à IA e escrever ou ajustar o texto.')
  expect(page.match(/type="checkbox"/g)).toHaveLength(6)
  expect(page.match(/checked=""/g)).toHaveLength(1)
  expect(page).toContain('Ver avaliações')
  expect(page).toContain('Configurar respostas automáticas')
  expect(page).toContain('Pessoas (1)')
  expect(page).toContain('1 de 6')
  expect(page).toContain('Desativar Ana')
})

test('03-03 · UC-01 · o dono não aparece com controles; estados vazio, convite e desativado', () => {
  const ownerOnly = list([member({ id: 'm1', name: 'Dona', role: 'owner', permissions: all(true) })])
  expect(ownerOnly).toContain('Você ainda não cadastrou ninguém')
  expect(ownerOnly).toContain('O dono sempre tem todas as permissões')
  expect(ownerOnly).not.toContain('type="checkbox"')
  expect(ownerOnly).toContain('Dono · Ativo · Todas')
  expect(list([member({ status: 'invited', role: 'manager' })])).toContain('Gerente · Convite pendente')
  expect(list([member({ status: 'disabled' })])).toContain('Reativar Ana')
})

test('03-03 · FR-02 · lê a equipe só do comércio escolhido e junta as permissões', async () => {
  const calls = []
  const query = (table, result) => {
    const chain = {
      select: columns => { calls.push(`${table}.select=${columns}`); return chain }, order: () => chain,
      eq: (column, value) => { calls.push(`${table}.${column}=${value}`); return chain },
      then: resolve => resolve(result),
    }
    return chain
  }
  const client = { from: table => table === 'members'
    ? query(table, { data: [
      { id: 'm1', name: 'Dona', email: 'd@e.test', role: 'owner', status: 'active' },
      { id: 'm2', name: 'Ana', email: 'a@e.test', role: 'staff', status: 'invited' }] })
    : query(table, { data: [{ member_id: 'm2', can_publish_responses: true }] }) }
  const [owner, ana] = await loadTeam(client, 'c1')
  expect(calls).toEqual([
    'members.select=id, name, email, role, status', 'members.commerce_id=c1',
    'member_permissions.select=member_id, can_view_reviews, can_write_responses, can_publish_responses, ' +
      'can_edit_responses, can_delete_responses, can_configure_automation',
    'member_permissions.commerce_id=c1'])
  expect(Object.values(owner.permissions).every(Boolean)).toBe(true)
  expect(ana.permissions).toEqual({ ...all(false), publish_responses: true })
  await expect(loadTeam({ from: t => query(t, { error: { code: '42501' } }) }, 'c1'))
    .rejects.toEqual({ code: '42501' })
})

test('03-03 · mapeia erros da gestão da equipe (03-02) para pt-BR', () => {
  expect(teamErrorMessage(null)).toBe('')
  expect(teamErrorMessage({ code: '23505' })).toContain('com este e-mail')
  expect(teamErrorMessage({ code: '22023' }, 'invite')).toContain('Confira o nome')
  // Mudar o dono ou um valor fora da lista não fala em nome e e-mail.
  expect(teamErrorMessage({ code: '22023' })).toContain('não é permitida')
  expect(teamErrorMessage({ code: '28000' })).toContain('sessão expirou')
  expect(teamErrorMessage({ code: '42501' })).toContain('Somente o dono')
  expect(teamErrorMessage({})).toContain('Tente novamente')
})

test('03-03 · FR-03 · parâmetros das funções da 03-02 seguem o contrato', () => {
  expect(inviteArgs('c1', ' Ana ', ' ana@e.test ', 'manager')).toEqual(
    { p_commerce_id: 'c1', p_name: 'Ana', p_email: 'ana@e.test', p_role: 'manager' })
  expect(permissionArgs('m2', 'publish_responses', false)).toEqual(
    { p_member_id: 'm2', p_permission: 'publish_responses', p_granted: false })
  expect(enabledArgs('m2', true)).toEqual({ p_member_id: 'm2', p_enabled: true })
})

// Promessa controlada: o teste decide quando a RPC e a releitura terminam.
const deferred = () => {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}
const harness = initial => {
  const state = { busy: false, message: '', members: initial, calls: 0 }
  const rpc = deferred()
  const reload = deferred()
  const io = {
    setBusy: busy => { state.busy = busy },
    setMessage: message => { state.message = message },
    update: change => { state.members = change(state.members) },
    setMembers: members => { state.members = members },
    reload: () => reload.promise,
  }
  const action = (permission = 'write_responses') => ({
    call: () => { state.calls += 1; return rpc.promise },
    apply: list => withPermission(list, 'm2', permission, true),
    done: 'concedida',
  })
  return { state, rpc, reload, io, action, lock: { current: false } }
}
const flush = () => new Promise(done => setTimeout(done, 0))

test('03-03 · revisão #68 · trava vale durante a RPC e a releitura, com o estado confirmado já aplicado', async () => {
  const h = harness([member()])
  const first = runTeamAction(h.lock, h.io, h.action())
  expect(h.state.busy).toBe(true)
  expect(h.state.message).toBe('Salvando…')
  // Segundo clique durante a RPC: não chama de novo.
  expect(await runTeamAction(h.lock, h.io, h.action('publish_responses'))).toBe(false)
  h.rpc.resolve({ error: null })
  await flush()
  // RPC confirmada, releitura pendente: caixa já marcada e ainda travada.
  expect(h.state.members[0].permissions.write_responses).toBe(true)
  expect(h.state.message).toBe('concedida')
  expect(h.state.busy).toBe(true)
  expect(await runTeamAction(h.lock, h.io, h.action())).toBe(false)
  h.reload.resolve([member({ permissions: { ...all(false), view_reviews: true, write_responses: true } })])
  expect(await first).toBe(true)
  expect(h.state.busy).toBe(false)
  expect(h.state.calls).toBe(1)
})

test('03-03 · revisão #68 · erro não aplica a mudança, relê e libera', async () => {
  const h = harness([member()])
  const run = runTeamAction(h.lock, h.io, h.action())
  h.rpc.resolve({ error: { code: '42501' } })
  await flush()
  expect(h.state.members[0].permissions.write_responses).toBe(false)
  expect(h.state.message).toContain('Somente o dono')
  expect(h.state.busy).toBe(true)
  h.reload.resolve([member()])
  expect(await run).toBe(false)
  expect(h.state.busy).toBe(false)
})

test('03-03 · revisão #68 · permissões aparecem bloqueadas enquanto salva', () => {
  const page = renderToStaticMarkup(
    <TeamList members={[member()]} busy onToggle={() => {}} onEnable={() => {}} />)
  // Seis caixas e o botão Desativar: bloqueados sem perder o foco.
  expect(page.match(/aria-disabled="true"/g)).toHaveLength(7)
  expect(page).not.toContain('disabled=""')
  expect(page).toContain('aria-busy="true"')
})

test('03-03 · revisão #68 · convite digitado durante o envio não é apagado; o enviado é limpo', () => {
  const sent = { name: 'Bia', email: 'bia@e.test', role: 'staff' }
  expect(afterInvite(sent, sent)).toEqual({ name: '', email: '', role: 'staff' })
  const typing = { name: 'Caio', email: 'bia@e.test', role: 'staff' }
  expect(afterInvite(typing, sent)).toBe(typing)
  expect(afterInvite({ ...sent, role: 'manager' }, sent)).toEqual({ ...sent, role: 'manager' })
})

test('03-03 · revisão #68 · exceção na RPC ou na releitura libera a trava; só o sucesso limpa o convite', async () => {
  const h = harness([member()])
  let cleared = 0
  const failing = runTeamAction(h.lock, h.io, {
    call: () => Promise.reject(new Error('rede')), done: 'ok', onSuccess: () => { cleared += 1 },
  })
  h.reload.resolve([member()])
  expect(await failing).toBe(false)
  expect(h.state.message).toContain('Tente novamente')
  expect([h.state.busy, h.lock.current, cleared]).toEqual([false, false, 0])

  const io = { ...h.io, reload: () => Promise.reject(new Error('rede')) }
  const ok = await runTeamAction(h.lock, io, {
    call: async () => ({ error: null }), apply: list => withPermission(list, 'm2', 'write_responses', true),
    done: 'concedida', onSuccess: () => { cleared += 1 },
  })
  // Releitura falhou: fica a lista com a mudança confirmada.
  expect([ok, cleared, h.state.members[0].permissions.write_responses, h.lock.current]).toEqual([true, 1, true, false])
})

test('layout dos wireframes · Equipe mostra a pessoa escolhida no painel; o dono vem primeiro', () => {
  const people = [member({ id: 'm1', name: 'Dona', role: 'owner', permissions: all(true) }),
    member(), member({ id: 'm3', name: 'Bruno', role: 'manager', permissions: all(true) })]
  const page = renderToStaticMarkup(<TeamList members={people} busy={false} selectedId="m3"
    onSelect={() => {}} onToggle={() => {}} onEnable={() => {}} />)
  expect(page).toContain('<h2 id="pessoa-titulo" tabindex="-1">Bruno</h2>')
  expect(page.match(/checked=""/g)).toHaveLength(6)
  expect(page.indexOf('Dona')).toBeLessThan(page.indexOf('Ana'))
  expect(page.match(/aria-current="true"/g)).toHaveLength(1)
  // A descrição fica ligada à caixa, sem alongar o nome dela.
  expect(page).toContain('aria-describedby="perm-view_reviews-hint"')
  expect(page).toContain('<label for="perm-view_reviews"><strong>Ver avaliações</strong></label>')
  // Sem escolha, abre a primeira pessoa da equipe, não o dono.
  expect(list(people)).toContain('<h2 id="pessoa-titulo" tabindex="-1">Ana</h2>')
})

test('layout dos wireframes · iniciais só com letras', () => {
  expect(initials('Pedro (você)')).toBe('PV')
  expect(initials('  ana  paula ribeiro')).toBe('AP')
  expect(initials('')).toBe('')
})
