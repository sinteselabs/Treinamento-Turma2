import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { DemoReviews } from './DemoReviews'

test('D-008 · demo mostra Google e Facebook sem comércio ou conexão', () => {
  const page = renderToStaticMarkup(<DemoReviews />)
  expect(page).toContain('Google')
  expect(page).toContain('Facebook')
  expect(page).toContain('Modo simulado')
  expect(page).toContain('não pertencem ao seu comércio')
})
