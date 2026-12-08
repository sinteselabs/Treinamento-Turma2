import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from './App'

test('T-014/T-015 · apresenta o Mesa10 em pt-BR e oferece um atalho para o conteúdo', () => {
  const page = renderToStaticMarkup(<App />)

  expect(page).toContain('<h1>Mesa10</h1>')
  expect(page).toContain('Acompanhe as avaliações do seu comércio')
  expect(page).toContain('<a href="#content">Pular para o conteúdo</a>')
  expect(page).toContain('<main id="content" tabindex="-1">')
})
