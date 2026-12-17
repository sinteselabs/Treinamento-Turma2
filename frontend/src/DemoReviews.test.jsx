import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { DemoReviews } from './DemoReviews'
import { DEFAULT_FILTERS } from './reviews'
import { ReviewsToolbar, SyncSummary } from './ReviewsScreen'

test('D-008 · demo mostra Google e Facebook sem comércio ou conexão e convive com barra de atualização', () => {
  const page = renderToStaticMarkup(
    <>
      <SyncSummary connections={null} />
      <ReviewsToolbar
        filters={DEFAULT_FILTERS}
        busy={false}
        onFilterChange={() => {}}
        onRefresh={() => {}}
        onClearAuthor={() => {}}
      />
      <DemoReviews />
    </>,
  )
  expect(page).toContain('Google')
  expect(page).toContain('Facebook')
  expect(page).toContain('Modo simulado')
  expect(page).toContain('não pertencem ao seu comércio')
  expect(page).toContain('Atualizar')
})
