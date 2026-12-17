// 02-04 · T-001/T-009 (Facebook): simulated reply, confirmation and reconciliation.
import assert from 'node:assert/strict'
import { MetaContractError } from './index.ts'
import { get_reply, type MetaReplyStore, publish_reply } from './replies.ts'

const connection = {
  commerce_id: 'commerce-synthetic-001', external_account_id: 'page-synthetic-001',
  connected_at: '2026-05-10T14:00:00Z', mode: 'simulated' as const,
  access_token: 'valid-synthetic-token', scopes: ['pages_read_user_content', 'pages_manage_engagement'],
}
const base = { connection, review_external_id: 'meta-fb-negative-002', text: 'Sentimos muito pela espera.', idempotency_key: 'resp-1' }

function code(fn: () => unknown) {
  try {
    fn()
  } catch (error) {
    if (error instanceof MetaContractError) return error.code
    throw error
  }
  return 'no_error'
}

Deno.test('T-001 · resposta fica na recomendação certa e é identificada como sintética', () => {
  const store: MetaReplyStore = new Map()
  const reply = publish_reply(base, store)
  assert.equal(reply.review_external_id, 'meta-fb-negative-002')
  assert.deepEqual([reply.mode, reply.origin, reply.externally_published], ['simulated', 'synthetic', false])
  assert.deepEqual(get_reply({ connection, idempotency_key: 'resp-1' }, store), reply)
})

Deno.test('03-08 · catálogo injetado respeita comércio e Página persistidos', () => {
  const store: MetaReplyStore = new Map()
  const local = { ...connection, commerce_id: 'commerce-local-82' }
  const catalog = [{
    external_id: 'recommendation-local-82', channel: 'facebook', origin: 'synthetic',
    commerce_id: local.commerce_id, page_id: local.external_account_id,
    text: 'Recomendo', recommendation: 'positive', rating: null,
    author_label: null, author_external_id: null,
    published_at: '2026-05-12T00:00:00Z', received_at: '2026-05-12T00:01:00Z',
  }]
  assert.equal(publish_reply({ connection: local, review_external_id: 'recommendation-local-82', text: 'Obrigado', idempotency_key: 'local-82', catalog }, store).externally_published, false)
  assert.equal(code(() => publish_reply({ connection: local, review_external_id: 'other', text: 'Obrigado', idempotency_key: 'other', catalog }, store)), 'not_found')
})

Deno.test('T-010 · mesma chave não publica duas vezes; chave reaproveitada com outro texto conflita', () => {
  const store: MetaReplyStore = new Map()
  const first = publish_reply(base, store)
  assert.deepEqual(publish_reply(base, store), first)
  assert.equal(store.size, 1)
  assert.equal(code(() => publish_reply({ ...base, text: 'Outro texto.' }, store)), 'duplicate_conflict')
})

Deno.test('T-009 · timeout depois da escrita: reconciliação acha a resposta e repetir não duplica', () => {
  const store: MetaReplyStore = new Map()
  assert.equal(code(() => publish_reply({ ...base, outcome: 'timeout_after_write' }, store)), 'timeout')
  const found = get_reply({ connection, idempotency_key: 'resp-1' }, store)
  assert.equal(found.review_external_id, base.review_external_id)
  assert.deepEqual(publish_reply(base, store), found)
  assert.equal(store.size, 1)
})

Deno.test('T-009 · timeout antes da escrita: nada encontrado, nova tentativa publica', () => {
  const store: MetaReplyStore = new Map()
  assert.equal(code(() => publish_reply({ ...base, outcome: 'timeout_before_write' }, store)), 'timeout')
  assert.equal(code(() => get_reply({ connection, idempotency_key: 'resp-1' }, store)), 'not_found')
  assert.equal(publish_reply(base, store).idempotency_key, 'resp-1')
})

Deno.test('02-04 · recomendação inexistente, de outra Página ou anterior à conexão não recebe resposta', () => {
  const store: MetaReplyStore = new Map()
  for (const review_external_id of ['nao-existe', 'meta-fb-before-activation']) {
    assert.equal(code(() => publish_reply({ ...base, review_external_id }, store)), 'not_found')
  }
  const otherPage = { ...connection, external_account_id: 'outra-pagina' }
  assert.equal(code(() => publish_reply({ ...base, connection: otherPage }, store)), 'not_found')
  assert.equal(store.size, 0)
})

Deno.test('02-04 · autorização, escopo e falhas do canal não gravam resposta', () => {
  const store: MetaReplyStore = new Map()
  const cases: [Parameters<typeof publish_reply>[0], string][] = [
    [{ ...base, connection: { ...connection, access_token: 'expired' } }, 'token_expired'],
    [{ ...base, connection: { ...connection, access_token: 'outro' } }, 'invalid_token'],
    [{ ...base, connection: { ...connection, scopes: ['pages_read_user_content'] } }, 'insufficient_scope'],
    [{ ...base, outcome: 'rate_limited' }, 'rate_limited'],
    [{ ...base, outcome: 'server_error' }, 'server_error'],
    [{ ...base, text: '   ' }, 'invalid_request'],
    [{ ...base, idempotency_key: '' }, 'invalid_request'],
  ]
  for (const [options, expected] of cases) assert.equal(code(() => publish_reply(options, store)), expected)
  assert.equal(store.size, 0)
})

Deno.test('02-04 · consulta respeita comércio e Página da conexão', () => {
  const store: MetaReplyStore = new Map()
  publish_reply(base, store)
  const otherCommerce = { ...connection, commerce_id: 'outro-comercio' }
  assert.equal(code(() => get_reply({ connection: otherCommerce, idempotency_key: 'resp-1' }, store)), 'not_found')
})
