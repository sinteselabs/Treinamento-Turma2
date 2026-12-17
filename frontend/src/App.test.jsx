import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from './App'
import { nextPasswordForSession, resolveRecoverMessage } from './AuthPanel'
import { formatCommerceCreateError } from './CommercePanel'
import { ThemeToggle } from './ThemeToggle'

test('T-014/T-015 · apresenta o Mesa10 em pt-BR, pilares do produto, alternador de tema e atalho para o conteúdo', () => {
  const page = renderToStaticMarkup(<App />)

  expect(page).toContain('<h1 class="site-brand">')
  expect(page).toContain('<a href="/"><img src="/brand/mesa10-logo-dark.svg" alt="Mesa10"')
  expect(page).toContain('/brand/mesa10-logo-light.svg')
  expect(page).toContain('Acompanhe as avaliações do seu comércio')
  expect(page).toContain('Google e Facebook centralizados')
  expect(page).toContain('Ativar tema claro')
  expect(page).toContain('<a href="#content">Pular para o conteúdo</a>')
  expect(page).toContain('<main id="content" tabindex="-1">')
})

test('NFR-07 · alternador de tema oferece ação acessível para tema claro', () => {
  const toggle = renderToStaticMarkup(<ThemeToggle />)
  expect(toggle).toContain('aria-label="Ativar tema claro"')
  expect(toggle).toContain('aria-pressed="false"')
})

test('T-029 · limpa senha em memória ao encerrar sessão e preserva proteção na recuperação', () => {
  expect(nextPasswordForSession(null, 'senha-secreta')).toBe('')
  expect(resolveRecoverMessage(null)).toContain('Se houver uma conta para este e-mail')
  expect(resolveRecoverMessage({ message: 'rate limit' })).toContain('Aguarde alguns minutos')
})

test('T-029/D-006 · mapeia códigos de erro da RPC create_commerce para mensagens em pt-BR', () => {
  expect(formatCommerceCreateError(null)).toBe('')
  expect(formatCommerceCreateError({ code: '23505' })).toBe(
    'Esta conta já possui um comércio cadastrado.',
  )
  expect(formatCommerceCreateError({ code: '28000' })).toBe(
    'Sua sessão expirou. Entre novamente.',
  )
  expect(formatCommerceCreateError({ code: '22023' })).toContain('Confirme seu e-mail')
})
