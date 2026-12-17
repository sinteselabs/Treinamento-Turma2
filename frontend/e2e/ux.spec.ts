import { expect, test, type Page } from '@playwright/test'
import { fakeSupabase, signInAsOwner } from './fake-supabase'

test.beforeEach(async ({ page }) => {
  await fakeSupabase(page)
  await signInAsOwner(page)
})

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
}

test('T-016 · conta, empresa e equipe cabem na tela', async ({ page }) => {
  for (const route of ['conta', 'empresa', 'equipe']) {
    await page.goto('/#/' + route)
    if (route === 'conta') {
      await page.getByText('Mostrar senhas').click()
      await expect(page.getByLabel('Confirmar nova senha')).toHaveAttribute('type', 'text')
    }
    if (route === 'empresa') {
      await expect(page.getByText(/Não foi possível ler/)).toBeVisible()
      await expect(page.getByText('Ativo', { exact: true })).toHaveCount(0)
    }
    if (route === 'equipe') {
      await page.getByText('Usar sugestão', { exact: false }).click()
      await expect(page.locator('.team-invite-form input:checked')).toHaveCount(2)
    } else {
      await page.getByText('Informações técnicas').click()
    }
    await fits(page)
  }
})

test('D-008 · conectar um canal, salvar modo assistido e experimentar sem publicar', async ({ page }) => {
  let connected = false
  let assisted = false
  let demo = false
  await page.route('**/rest/v1/automation_configs*', route => route.fulfill({ json: [{
    enabled: false, assisted, config_version: assisted ? 2 : 1,
    selection_criteria_json: assisted ? { ratings: [4, 5], recommendation_types: ['positive'], include_without_text: false } : {},
  }] }))
  await page.route('**/rest/v1/responses*', route => route.fulfill({ json: [] }))
  await page.route('**/functions/v1/suggest-reply', route => route.fulfill({ json: { text: 'Agradecemos a visita!' } }))
  await page.route('**/rest/v1/rpc/*', route => {
    const rpc = route.request().url().split('/').pop()
    if (rpc === 'connect_simulated_channel') connected = true
    if (rpc === 'list_channel_connections') return route.fulfill({ json: ['google', 'facebook'].map(channel => ({
      channel, mode: 'simulated', status: connected && channel === 'google' ? 'connected' : 'pending',
    })) })
    if (rpc === 'save_reply_preferences') {
      assisted = route.request().postDataJSON().p_assisted
      return route.fulfill({ json: 2 })
    }
    if (rpc === 'assisted_replies') return route.fulfill({ json: assisted })
    if (rpc === 'create_demo_review') demo = true
    if (rpc === 'review_inbox') return route.fulfill({ json: {
      reviews: demo ? [{ id: 'r', channel: 'google', origin: 'synthetic', rating: 5,
        received_at: '2026-12-17T00:00:00Z', review_text: 'Adorei!', author_name: 'Cliente' }] : [],
      counts: { total: Number(demo), pending: Number(demo), answered: 0, negative: 0 },
    } })
    return route.fulfill({ json: [] })
  })
  await page.goto('/')
  await page.getByText('Conectar canal', { exact: true }).click()
  await page.getByText('Conectar Google em modo simulado').click()
  await page.getByText('Escolher como responder').click()
  await page.getByLabel('Receber sugestões da IA').check()
  await fits(page)
  await page.getByText('Salvar configuração').click()
  await expect(page.locator('#automacao-status')).toContainText(/salva/i)
  await page.getByText('Ir para avaliações').click()
  await page.getByText('Gerar avaliação de demonstração').click()
  await page.getByText('Gerar resposta com IA').click()
  await expect(page.locator('textarea')).toHaveValue('Agradecemos a visita!')
  await fits(page)
})
