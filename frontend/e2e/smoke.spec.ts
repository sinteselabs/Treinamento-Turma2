import { expect, test } from '@playwright/test'
import { OWNER, fakeSupabase, signInAsOwner } from './fake-supabase'

test.beforeEach(({ page }) => fakeSupabase(page))

// T-016: a tela abre a partir de 360 px sem rolagem horizontal.
test('login abre e cabe na tela (T-016)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByLabel('Senha')).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)
})

test('credencial inválida mostra aviso sem sair da tela (T-029)', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('E-mail').fill('nao-existe@e2e.test')
  await page.getByLabel('Senha').fill('senha-de-teste')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('E-mail ou senha inválidos.')
})

test('dono navega até a equipe (FR-04, T-015)', async ({ page }) => {
  await signInAsOwner(page)
  await page.goto('/')
  await expect(page.getByText(OWNER.commerceName).first()).toBeVisible()
  if (await page.getByText('Mais', { exact: true }).isVisible()) await page.getByText('Mais', { exact: true }).click()
  await page.getByRole('link', { name: 'Equipe' }).click()
  await expect(page.getByRole('heading', { name: 'Equipe', level: 1 })).toBeVisible()
  await expect(page.getByText('Gerente Teste').first()).toBeVisible()
})
