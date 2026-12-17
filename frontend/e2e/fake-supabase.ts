import type { Page } from '@playwright/test'
import { FAKE_SUPABASE_URL } from '../playwright.config'

// 05-03 · helper de contas de teste: valores fictícios, só existem neste arquivo e no
// Supabase falso abaixo. Nunca apontam para um projeto Supabase real.
export const OWNER = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'dono@e2e.test',
  commerceId: '00000000-0000-4000-8000-0000000000c1',
  memberId: '00000000-0000-4000-8000-0000000000a1',
  commerceName: 'Padaria Teste',
}

const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

// Intercepta o host falso: sem sessão, o login falha; com sessão (signIn), o dono
// de um comércio com a equipe abaixo é devolvido (consultas de 03-02/03-03).
export async function fakeSupabase(page: Page) {
  await page.route(`${FAKE_SUPABASE_URL}/**`, route => {
    const url = new URL(route.request().url())
    const path = url.pathname
    const select = url.searchParams.get('select') ?? ''
    if (path.startsWith('/auth/v1/token')) return route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"invalid_grant"}' })
    if (path === '/rest/v1/members' && select.includes('commerces')) {
      return route.fulfill(json([{ id: OWNER.memberId, commerce_id: OWNER.commerceId, role: 'owner', commerces: { name: OWNER.commerceName } }]))
    }
    if (path === '/rest/v1/members') {
      return route.fulfill(json([
        { id: OWNER.memberId, name: 'Dona Teste', email: OWNER.email, role: 'owner', status: 'active' },
        { id: '00000000-0000-4000-8000-0000000000a2', name: 'Gerente Teste', email: 'gerente@e2e.test', role: 'manager', status: 'active' },
      ]))
    }
    if (path === '/rest/v1/rpc/list_channel_connections' || path === '/rest/v1/rpc/my_invitations' || path === '/rest/v1/member_permissions') {
      return route.fulfill(json([]))
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"não simulado"}' })
  })
}

// Sessão persistida no formato do supabase-js (chave sb-<host>-auth-token), válida por 1 h.
export async function signInAsOwner(page: Page) {
  const session = {
    access_token: 'e2e-access-token', refresh_token: 'e2e-refresh-token', token_type: 'bearer',
    expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: OWNER.id, email: OWNER.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), ['sb-e2e-auth-token', JSON.stringify(session)])
}
