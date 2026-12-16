import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { enabledArgs, inviteArgs, loadTeam, permissionArgs, teamErrorMessage } from './team'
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
  expect(page.match(/type="checkbox"/g)).toHaveLength(6)
  expect(page.match(/checked=""/g)).toHaveLength(1)
  expect(page).toContain('Ver avaliações')
  expect(page).toContain('Configurar automação')
  expect(page).toContain('Desativar Ana')
})

test('03-03 · UC-01 · o dono não aparece com controles; estados vazio, convite e desativado', () => {
  expect(list([member({ id: 'm1', name: 'Dona', role: 'owner', permissions: all(true) })]))
    .toContain('Nenhuma pessoa na equipe ainda')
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
