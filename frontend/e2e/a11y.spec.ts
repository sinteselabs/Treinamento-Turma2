import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { fakeSupabase, signInAsOwner } from './fake-supabase'

test.beforeEach(({ page }) => fakeSupabase(page))

// T-015 (base): checagem automática WCAG 2.2 AA. A auditoria manual, com teclado e
// leitor de tela, continua com a 05-01.
const audit = (page: import('@playwright/test').Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()

test('login sem violações automáticas (T-015)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  expect((await audit(page)).violations).toEqual([])
})

test('equipe sem violações automáticas (T-015)', async ({ page }) => {
  await signInAsOwner(page)
  await page.goto('/#/equipe')
  await expect(page.getByRole('heading', { name: 'Equipe', level: 1 })).toBeVisible()
  await expect(page.getByText('Gerente Teste').first()).toBeVisible()
  expect((await audit(page)).violations).toEqual([])
})
