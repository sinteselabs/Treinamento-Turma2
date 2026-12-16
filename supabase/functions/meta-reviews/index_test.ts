import {
  fetch_new_reviews, META_SYNTHETIC_CATALOG, MetaContractError, metaReviewsHandler,
} from './index.ts'

function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error('Expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual))
  }
}

const connection = {
  commerce_id: 'commerce-synthetic-001', external_account_id: 'page-synthetic-001',
  connected_at: '2026-05-10T14:00:00Z', mode: 'simulated' as const,
  access_token: 'valid-synthetic-token', scopes: ['pages_read_user_content'],
}
const first = META_SYNTHETIC_CATALOG[0]

Deno.test('FR-05 · deduplica, normaliza e preserva ausências e origem', () => {
  const result = fetch_new_reviews({ connection, page_size: 10 })
  equal(result.reviews.length, 5)
  equal(result.reviews.map((r) => r.recommendation), ['positive', 'negative', 'positive', 'positive', 'negative'])
  equal(result.reviews[2], {
    external_id: 'meta-fb-no-text-003', channel: 'facebook', origin: 'synthetic',
    commerce_id: connection.commerce_id, text: null, rating: null, recommendation: 'positive',
    author_label: null, author_external_id: null, published_at: null, received_at: '2026-05-12T16:20:00.000000Z',
  })
  for (const other of [{ commerce_id: 'outro' }, { external_account_id: 'outra' }]) {
    equal(fetch_new_reviews({ connection: { ...connection, ...other } }).reviews, [])
  }
})

Deno.test('FR-05 · publicação posterior à conexão e fallback de recebimento estrito', () => {
  const connected_at = '2026-05-10T11:30:00.000001-03:00'
  const after = '2026-05-10T14:30:00.000002Z'
  const result = fetch_new_reviews({ connection: { ...connection, connected_at } }, [
    first, { ...first, external_id: 'igual', published_at: connected_at },
    { ...first, external_id: 'antiga', published_at: null, received_at: connected_at },
    { ...first, external_id: 'nova', published_at: after },
    { ...first, external_id: 'sem-data', published_at: null, received_at: after },
  ])
  equal(result.reviews.map((r) => r.external_id), ['sem-data', 'nova'])
})

Deno.test('T-007 · cursor por microssegundo e ID, sem perda ou repetição', () => {
  const catalog = ['á', 'a', 'Z', '0'].map((external_id, i) => ({
    ...first, external_id, received_at: '2026-05-10T14:35:00.00000' + (i === 3 ? 2 : 1) + 'Z',
  }))
  let since_cursor: string | null = null
  for (const id of ['Z', 'a', 'á', '0']) {
    const page = fetch_new_reviews({ connection, page_size: 1, since_cursor }, catalog)
    equal(page.reviews.map((r) => r.external_id), [id])
    since_cursor = page.next_cursor
  }
  equal(fetch_new_reviews({ connection, since_cursor }, catalog).reviews, [])
})

Deno.test('T-007 · duplicata com autor divergente é conflito', () => {
  try {
    fetch_new_reviews({ connection }, [first, { ...first, author_label: 'Outro' }])
    throw new Error('expected conflict')
  } catch (error) {
    equal(error instanceof MetaContractError && error.code, 'duplicate_conflict')
  }
})

const demoRequest = {
  mode: connection.mode, access_token: connection.access_token, scopes: connection.scopes,
}

async function post(body: unknown) {
  return await metaReviewsHandler(new Request('https://example.test/meta-reviews', {
    method: 'POST', body: JSON.stringify(body),
  }))
}

Deno.test('T-007 · falhas sem segredo, cursor ou sucesso falso e retomada da mesma página', async () => {
  const since_cursor = fetch_new_reviews({ connection }).next_cursor
  for (const [fields, status, error_code] of [
    [{ access_token: 'segredo' }, 401, 'invalid_token'],
    [{ access_token: 'expired' }, 401, 'token_expired'],
    [{ access_token: 'timeout' }, 401, 'invalid_token'],
    [{ scopes: [] }, 403, 'insufficient_scope'],
    [{ scopes: undefined }, 403, 'insufficient_scope'],
    [{ mode: 'real' }, 400, 'invalid_request'],
    [{ access_token: undefined }, 401, 'invalid_token'],
  ] as const) {
    const response = await post({ connection: { ...demoRequest, ...fields }, since_cursor })
    equal(response.status, status)
    equal(await response.json(), { mode: 'simulated', origin: 'synthetic', synchronized: false, error_code })
  }
  equal((await post({ connection: demoRequest, scenario: 'rate_limited' })).status, 400)
  equal((await post({ connection: demoRequest, scenario: 'desconhecido' })).status, 400)
  equal((await post({ connection: demoRequest, since_cursor: 'invalido' })).status, 400)
  equal((await post(null)).status, 400)
  const page = await (await post({ connection: demoRequest, since_cursor })).json()
  equal(page.synchronized, true)
  equal(page.reviews[0].external_id, 'meta-fb-no-text-003')
  equal(JSON.stringify(page).includes(connection.access_token), false)
})

Deno.test('T-007 · cenários só no adaptador local e páginas de até 100 itens', async () => {
  for (const scenario of ['token_expired', 'timeout', 'rate_limited']) {
    try {
      fetch_new_reviews({ connection, scenario })
      throw new Error('expected simulated failure')
    } catch (error) {
      equal(error instanceof MetaContractError && error.code, scenario)
    }
    equal((await post({ connection: demoRequest, scenario, test: true })).status, 400)
  }
  for (const page_size of [0, -1, 1.5, 101]) {
    equal((await post({ connection: demoRequest, page_size })).status, 400)
  }
  equal((await post({ connection: demoRequest, page_size: 100 })).status, 200)
})

Deno.test('FR-02 · POST restrito à demonstração, sem escolha de comércio, Página ou marco', async () => {
  for (const override of [
    { commerce_id: 'outro' }, { external_account_id: 'outra' },
    { connected_at: '2000-01-01T00:00:00Z' }, { connected_at: '2099-01-01T00:00:00Z' },
  ]) {
    for (const body of [{ connection: { ...demoRequest, ...override } }, { connection: demoRequest, ...override }]) {
      const response = await post(body)
      equal(response.status, 400)
      equal(await response.json(), {
        mode: 'simulated', origin: 'synthetic', synchronized: false, error_code: 'invalid_request',
      })
    }
  }
  const page = await (await post({ connection: demoRequest, page_size: 100 })).json()
  equal(page.reviews.length, 5)
  equal(page.reviews.every((r: { commerce_id: string }) => r.commerce_id === connection.commerce_id), true)
})

Deno.test('T-007 · o POST exclui publicação anterior ao marco mesmo se recebida depois', async () => {
  const id = 'meta-fb-before-activation'
  const earlier = { ...connection, connected_at: '2026-05-10T13:59:59Z' }
  equal(fetch_new_reviews({ connection: earlier }).reviews[0].external_id, id)
  const page = await (await post({ connection: demoRequest, page_size: 100 })).json()
  equal(page.reviews.some((r: { external_id: string }) => r.external_id === id), false)
})

Deno.test('T-007 · página vazia preserva o cursor para a próxima sincronização', async () => {
  const page = await (await post({ connection: demoRequest, page_size: 100 })).json()
  equal(typeof page.next_cursor, 'string')
  const end = await (await post({ connection: demoRequest, since_cursor: page.next_cursor })).json()
  equal(end.reviews, [])
  equal(end.next_cursor, page.next_cursor)
})

Deno.test('T-007 · rejeita método indevido e JSON inválido', async () => {
  const url = 'https://example.test/meta-reviews'
  const get = await metaReviewsHandler(new Request(url))
  equal(get.status, 405)
  equal(get.headers.get('Allow'), 'POST')
  const malformed = await metaReviewsHandler(new Request(url, { method: 'POST', body: '{' }))
  equal(malformed.status, 400)
  equal(await malformed.json(), {
    mode: 'simulated', origin: 'synthetic', synchronized: false, error_code: 'invalid_request',
  })
})
