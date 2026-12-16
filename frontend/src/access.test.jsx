import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { allowedScreens, buildAccess, invitationErrorMessage, loadAccess, resolveScreen } from './access'
import { Workspace } from './AppShell'
import { InvitationList } from './Invitations'

const row = (role, flags = {}) => ({
  id: 'm1', commerce_id: 'c1', role, commerces: { name: 'Café Central' },
  member_permissions: flags,
})

test('03-03 · FR-03 · dono tem as seis permissões e vê todas as telas', () => {
  const owner = buildAccess(row('owner'))
  expect(Object.values(owner.permissions).every(Boolean)).toBe(true)
  expect(allowedScreens(owner)).toEqual(['avaliacoes', 'conexoes', 'automacao', 'equipe'])
})

test('03-03 · FR-04 · gerente e funcionário veem só o que foi concedido', () => {
  const viewer = buildAccess(row('staff', { can_view_reviews: true }))
  expect(allowedScreens(viewer)).toEqual(['avaliacoes'])
  const automation = buildAccess(row('manager', { can_configure_automation: true }))
  expect(allowedScreens(automation)).toEqual(['automacao'])
  // Equipe e conexões são só do dono, mesmo com as seis permissões.
  const everything = buildAccess(row('manager', {
    can_view_reviews: true, can_write_responses: true, can_publish_responses: true,
    can_edit_responses: true, can_delete_responses: true, can_configure_automation: true,
  }))
  expect(allowedScreens(everything)).toEqual(['avaliacoes', 'automacao'])
  expect(allowedScreens(buildAccess(row('staff', null)))).toEqual([])
})

test('03-03 · FR-04 · endereço de tela não concedida cai na primeira permitida', () => {
  const viewer = buildAccess(row('staff', { can_view_reviews: true }))
  expect(resolveScreen('#/equipe', viewer)).toBe('avaliacoes')
  expect(resolveScreen('#/qualquer', viewer)).toBe('avaliacoes')
  expect(resolveScreen('', viewer)).toBe('avaliacoes')
  const owner = buildAccess(row('owner'))
  expect(resolveScreen('#/equipe', owner)).toBe('equipe')
  expect(resolveScreen('#/equipe', buildAccess(row('staff', {})))).toBeNull()
})

test('03-03 · FR-04 · o menu não mostra telas sem permissão', () => {
  const page = renderToStaticMarkup(
    <Workspace access={buildAccess(row('staff', { can_view_reviews: true }))} hash="#/equipe" />)
  expect(page).toContain('Avaliações e respostas')
  expect(page).not.toContain('#/equipe')
  expect(page).not.toContain('#/conexoes')
  expect(page).toContain('aria-current="page"')
  const blocked = renderToStaticMarkup(
    <Workspace access={buildAccess(row('staff', {}))} hash="" />)
  expect(blocked).toContain('ainda não tem permissões')
  expect(blocked).not.toContain('<nav')
})

test('03-03 · UC-01 · cada convite pendente tem aceitar e recusar com nome acessível', () => {
  const page = renderToStaticMarkup(<InvitationList busy={false} onAccept={() => {}}
    onDecline={() => {}} invitations={[
      { invitation_id: 'i1', commerce_name: 'Café Central', member_role: 'manager' },
      { invitation_id: 'i2', commerce_name: 'Padaria Sol', member_role: 'staff' },
    ]} />)
  expect(page).toContain('Café Central</strong> · Gerente')
  expect(page).toContain('aria-label="Aceitar convite de Padaria Sol"')
  expect(page).toContain('aria-label="Recusar convite de Café Central"')
})

test('03-03 · mapeia erros dos convites (03-02) para mensagens em pt-BR', () => {
  expect(invitationErrorMessage(null)).toBe('')
  expect(invitationErrorMessage({ code: '22023' })).toContain('Confirme seu e-mail')
  expect(invitationErrorMessage({ code: '23505' })).toContain('já faz parte')
  expect(invitationErrorMessage({ code: '42501' })).toContain('não está mais disponível')
  expect(invitationErrorMessage({})).toContain('Tente novamente')
})

test('03-03 · FR-04 · lê só vínculos ativos da própria conta e junta as permissões', async () => {
  const calls = []
  const query = (table, result) => {
    const chain = {
      select: () => chain, order: () => chain,
      eq: (column, value) => { calls.push(`${table}.${column}=${value}`); return chain },
      in: (column, values) => { calls.push(`${table}.${column} in ${values}`); return chain },
      then: resolve => resolve(result),
    }
    return chain
  }
  const client = { from: table => table === 'members'
    ? query(table, { data: [{ id: 'm1', commerce_id: 'c1', role: 'staff', commerces: { name: 'Café' } }] })
    : query(table, { data: [{ member_id: 'm1', can_view_reviews: true }] }) }
  const [access] = await loadAccess(client, 'u1')
  expect(calls).toEqual(['members.auth_user_id=u1', 'members.status=active',
    'member_permissions.member_id in m1'])
  expect(allowedScreens(access)).toEqual(['avaliacoes'])
  const failing = { from: table => query(table, { error: { code: 'PGRST' } }) }
  await expect(loadAccess(failing, 'u1')).rejects.toEqual({ code: 'PGRST' })
})
