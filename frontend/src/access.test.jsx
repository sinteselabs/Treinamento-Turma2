import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  allowedScreens, buildAccess, invitationErrorMessage, isFinalAnswer, keepSelection, loadAccess,
  resolveScreen, stillAnswered, withoutAnswered,
} from './access'
import { AccountFooter, Workspace } from './AppShell'
import { validatePasswordUpdate } from './AccountScreen'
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

test('03-03 · aceitar convite não troca o comércio que está na tela', () => {
  const a = buildAccess({ ...row('staff'), id: 'mA', commerce_id: 'cA' })
  const b = buildAccess({ ...row('owner'), id: 'mB', commerce_id: 'cB' })
  const first = keepSelection(null, [b])
  expect(first).toBe('mB')
  expect(keepSelection(first, [a, b])).toBe('mB')
  expect(keepSelection(first, [a])).toBe('mA')
  expect(keepSelection(first, [])).toBeNull()
})

test('03-03 · convite respondido sai da lista antes da recarga', () => {
  const invitations = [
    { invitation_id: 'i1', commerce_name: 'A', member_role: 'staff' },
    { invitation_id: 'i2', commerce_name: 'B', member_role: 'staff' },
  ]
  expect(withoutAnswered(invitations, new Set(['i1'])).map(i => i.invitation_id)).toEqual(['i2'])
  // A recarga atrasada ainda traz i1: continua fora.
  expect(withoutAnswered(invitations, new Set(['i1', 'i2']))).toEqual([])
})

test('03-03 · convite reativado com o mesmo ID volta depois de uma recarga sem ele', () => {
  const a = { invitation_id: 'A', commerce_name: 'A', member_role: 'staff' }
  const c = { invitation_id: 'C', commerce_name: 'C', member_role: 'staff' }
  // Recarga atrasada ainda traz A: continua travado.
  expect([...stillAnswered(new Set(['A']), [a, c])]).toEqual(['A'])
  // Recarga sem A confirma a saída e solta o ID.
  const released = stillAnswered(new Set(['A', 'C']), [])
  expect(released.size).toBe(0)
  // A reativado aparece de novo.
  expect(withoutAnswered([a], released)).toEqual([a])
})

test('03-03 · só resposta confirmada ou convite indisponível tira o convite da lista', () => {
  expect([null, { code: '42501' }, { code: '23505' }].every(isFinalAnswer)).toBe(true)
  expect([{ code: '22023' }, { code: '28000' }, { code: 'PGRST' }, {}].some(isFinalAnswer)).toBe(false)
})

test('layout dos wireframes · barra lateral com logo, comércio, menu, conta e título da página', () => {
  const page = renderToStaticMarkup(
    <Workspace access={buildAccess(row('owner', {}))} hash="#/automacao"
      account={<AccountFooter email="dona@exemplo.test" role="Dono" onSignOut={() => {}} />} />)
  expect(page).toContain('class="app-sidebar"')
  expect(page).toContain('<img src="/brand/mesa10-logo-dark.svg" alt="Mesa10"')
  expect(page).toContain('Respostas automáticas')
  expect(page).toContain('class="short-label">Automação<')
  expect(page).toContain('<h1 id="pagina-titulo">Respostas automáticas</h1>')
  expect(page).toContain('aria-labelledby="pagina-titulo"')
  expect(page).toContain('dona@exemplo.test')
  expect(page).toContain('>Sair</button>')
})

test('UI/UX · avaliações em preparação oferece atalhos claros conforme permissão', () => {
  const ownerPage = renderToStaticMarkup(
    <Workspace access={buildAccess(row('owner', {}))} hash="#/avaliacoes" />)
  expect(ownerPage).toContain('Nenhuma avaliação recebida ainda')
  expect(ownerPage).toContain('href="#/conexoes"')
  expect(ownerPage).toContain('href="#/automacao"')

  const staffViewer = renderToStaticMarkup(
    <Workspace access={buildAccess(row('staff', { can_view_reviews: true }))} hash="#/avaliacoes" />)
  expect(staffViewer).toContain('Nenhuma avaliação recebida ainda')
  expect(staffViewer).not.toContain('href="#/conexoes"')
  expect(staffViewer).not.toContain('href="#/automacao"')
})

test('UI/UX · empresa e dados e validação de senha em Minha conta', () => {
  const companyPage = renderToStaticMarkup(
    <Workspace access={buildAccess(row('owner', {}))} hash="#/empresa"
      account={<AccountFooter email="dona@exemplo.test" role="Dono" onSignOut={() => {}} />} />)
  expect(companyPage).toContain('<h1 id="pagina-titulo">Empresa e dados</h1>')
  expect(companyPage).toContain('Cadastro do estabelecimento')
  expect(companyPage).toContain('Dados pessoais, IA e retenção')
  expect(companyPage).toContain('href="#/conta"')

  expect(validatePasswordUpdate('12345', '12345')).toContain('6 caracteres')
  expect(validatePasswordUpdate('123456', '654321')).toContain('não conferem')
  expect(validatePasswordUpdate('123456', '123456')).toBeNull()
})
