// 02-02 · T-001/T-009 (Google): simulated reply, confirmation and reconciliation.
import assert from "node:assert/strict"
import {
  InsufficientScopeError, InvalidTokenError, RateLimitedError, ReviewContractError, ReviewFetchError,
  ReviewFetchTimeoutError, TokenExpiredError,
} from "./index.ts"
import { get_reply, type GoogleReplyStore, publish_reply, ReplyConflictError, ReplyNotFoundError } from "./replies.ts"
import { classifyPublishError, responseActionsHandler } from '../response-actions/index.ts'
import { MetaContractError } from '../meta-reviews/index.ts'

const connection = {
  commerce_id: "commerce-synthetic-001", external_account_id: "account-synthetic-google",
  connected_at: "2026-02-01T00:00:00Z", mode: "simulated" as const, access_token: "valid-synthetic-token",
}
const base = { connection, review_external_id: "google-sim-004", text: "Sentimos muito pela experiência." }

Deno.test("T-001 · resposta fica na avaliação certa e é identificada como sintética", () => {
  const store: GoogleReplyStore = new Map()
  const reply = publish_reply(base, store)
  assert.equal(reply.review_external_id, "google-sim-004")
  assert.deepEqual([reply.mode, reply.origin, reply.externally_published], ["simulated", "synthetic", false])
  assert.deepEqual(get_reply({ connection, review_external_id: "google-sim-004" }, store), reply)
  assert.throws(() => get_reply({ connection, review_external_id: "google-sim-005" }, store), ReplyNotFoundError)
})

Deno.test("T-001 · avaliação acrescentada aceita resposta simulada", () => {
  const store: GoogleReplyStore = new Map()
  const reply = publish_reply({ ...base, review_external_id: "google-sim-029" }, store)
  assert.equal(reply.review_external_id, "google-sim-029")
  assert.deepEqual([reply.origin, reply.externally_published], ["synthetic", false])
})

Deno.test("03-08 · catálogo injetado respeita o comércio da avaliação persistida", () => {
  const store: GoogleReplyStore = new Map()
  const local = { ...connection, commerce_id: 'commerce-local-82' }
  const catalog = [{
    external_id: 'review-local-82', channel: 'google', origin: 'synthetic',
    commerce_id: local.commerce_id, text: 'Avaliação de teste', rating: 5,
    recommendation: null, author_label: null, author_external_id: null,
    published_at: '2026-03-01T00:00:00Z', received_at: '2026-03-01T00:01:00Z',
  }]
  const result = publish_reply({ connection: local, review_external_id: 'review-local-82', text: 'Obrigado', catalog }, store)
  assert.equal(result.externally_published, false)
  assert.throws(() => publish_reply({ connection: local, review_external_id: 'other', text: 'Obrigado', catalog }, store), ReplyNotFoundError)
})

Deno.test('03-08 · HTTP confirma no banco apenas após adaptador sintético', async () => {
  const reservation = {
    response_id: 'response-http-82', version: 2, body: 'Obrigado', channel: 'google',
    external_review_id: 'review-http-82', external_account_id: 'account-synthetic-google',
    connected_at: '2026-02-01T00:00:00Z', mode: 'simulated', review_text: 'Ótimo', rating: 5,
    recommendation_type: null, published_at: '2026-03-01T00:00:00Z', received_at: '2026-03-01T00:01:00Z',
  }
  const calls: string[] = []
  const call = async (_url: string, _key: string, _token: string, name: string,
      args: Record<string, unknown>) => {
    calls.push(name)
    if (name === 'reserve_response_publish') return { data: reservation, error: null }
    assert.equal(args.p_outcome, 'confirmed')
    return { data: { status: 'published', version: 3 }, error: null }
  }
  const request = new Request('https://example.test/functions/v1/response-actions', {
    method: 'POST', headers: { Authorization: 'Bearer test-user' },
    body: JSON.stringify({ commerce_id: 'commerce-http-82', response_id: 'response-http-82', expected_version: 1 }),
  })
  const response = await responseActionsHandler(request, {
    url: 'https://example.test', anonKey: 'anon-test', serviceKey: 'service-test', call,
  })
  assert.equal(response.status, 200)
  assert.deepEqual(calls, ['reserve_response_publish', 'finish_response_publish'])
  assert.deepEqual(await response.json(), {
    response_id: 'response-http-82', version: 3, status: 'published',
    mode: 'simulated', externally_published: false,
  })
})

Deno.test('T-012 · HTTP recusa chamada direta sem JWT', async () => {
  const request = new Request('https://example.test/functions/v1/response-actions', {
    method: 'POST', body: JSON.stringify({ commerce_id: 'c81', response_id: 'r81', expected_version: 1 }),
  })
  const response = await responseActionsHandler(request)
  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error_code: 'authentication_required' })
})

Deno.test('T-009 · 5xx e erros ambíguos não viram falha segura', () => {
  assert.equal(classifyPublishError(new ReviewFetchError('server error')), 'uncertain')
  assert.equal(classifyPublishError(new ReviewFetchTimeoutError('timeout')), 'uncertain')
  assert.equal(classifyPublishError(new MetaContractError('server_error')), 'uncertain')
  assert.equal(classifyPublishError(new MetaContractError('timeout')), 'uncertain')
  assert.equal(classifyPublishError(new RateLimitedError()), 'failed')
  assert.equal(classifyPublishError(new MetaContractError('not_found')), 'failed')
})

Deno.test('T-009 · confirmação perdida pode ser reconciliada sem republicar', async () => {
  const reservation = {
    response_id: 'response-recover-82', version: 2, body: 'Obrigado', channel: 'google',
    external_review_id: 'review-recover-82', external_account_id: 'account-synthetic-google',
    connected_at: '2026-02-01T00:00:00Z', mode: 'simulated', review_text: 'Ótimo', rating: 5,
    recommendation_type: null, published_at: '2026-03-01T00:00:00Z', received_at: '2026-03-01T00:01:00Z',
  }
  const calls: string[] = []
  const call = async (_url: string, _key: string, _token: string, name: string,
      args: Record<string, unknown>) => {
    calls.push(name)
    if (name === 'reserve_response_publish') return { data: reservation, error: null }
    if (name === 'reconcile_response_publish') return { data: { ...reservation, version: 3 }, error: null }
    assert.equal(args.p_outcome, 'confirmed')
    return calls.filter((item) => item === 'finish_response_publish').length === 1
      ? { data: null, error: { code: '503' } }
      : { data: { status: 'published', version: 4 }, error: null }
  }
  const services = { url: 'https://example.test', anonKey: 'anon-test',
    serviceKey: 'service-test', call }
  const request = (body: Record<string, unknown>) => new Request('https://example.test/functions/v1/response-actions', {
    method: 'POST', headers: { Authorization: 'Bearer test-user' }, body: JSON.stringify(body),
  })
  const first = await responseActionsHandler(request({ commerce_id: 'commerce-recover-82',
    response_id: 'response-recover-82', expected_version: 1 }), services)
  assert.equal(first.status, 503)
  assert.equal((await first.json()).recovery_action, 'reconcile')
  const second = await responseActionsHandler(request({ action: 'reconcile',
    commerce_id: 'commerce-recover-82', response_id: 'response-recover-82' }), services)
  assert.equal(second.status, 200)
  assert.equal((await second.json()).status, 'published')
  assert.deepEqual(calls, ['reserve_response_publish', 'finish_response_publish',
    'reconcile_response_publish', 'finish_response_publish'])
})

Deno.test('T-009 · ausência na memória volátil mantém resultado incerto', async () => {
  const call = async (_url: string, _key: string, _token: string, name: string) => {
    assert.equal(name, 'reconcile_response_publish')
    return { data: {
      response_id: 'response-missing-82', version: 3, body: 'Obrigado', channel: 'google',
      external_review_id: 'review-missing-82', external_account_id: 'account-synthetic-google',
      connected_at: '2026-02-01T00:00:00Z', mode: 'simulated', review_text: 'Ótimo', rating: 5,
      recommendation_type: null, published_at: '2026-03-01T00:00:00Z', received_at: '2026-03-01T00:01:00Z',
    }, error: null }
  }
  const response = await responseActionsHandler(new Request('https://example.test/functions/v1/response-actions', {
    method: 'POST', headers: { Authorization: 'Bearer test-user' },
    body: JSON.stringify({ action: 'reconcile', commerce_id: 'commerce-missing-82', response_id: 'response-missing-82' }),
  }), { url: 'https://example.test', anonKey: 'anon-test', serviceKey: 'service-test', call })
  assert.equal(response.status, 202)
  assert.equal((await response.json()).status, 'uncertain_result')
})

Deno.test('T-009 · confirmação HTTP perdida consulta estado published já gravado', async () => {
  const call = async (_url: string, _key: string, _token: string, name: string) => {
    assert.equal(name, 'reconcile_response_publish')
    return { data: { response_id: 'response-confirmed-82', version: 3,
      status: 'published' }, error: null }
  }
  const response = await responseActionsHandler(new Request('https://example.test/functions/v1/response-actions', {
    method: 'POST', headers: { Authorization: 'Bearer test-user' },
    body: JSON.stringify({ action: 'reconcile', commerce_id: 'commerce-confirmed-82', response_id: 'response-confirmed-82' }),
  }), { url: 'https://example.test', anonKey: 'anon-test', serviceKey: 'service-test', call })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).status, 'published')
})

Deno.test("T-009 · repetir o mesmo texto não cria segunda resposta; outro texto conflita", () => {
  const store: GoogleReplyStore = new Map()
  const first = publish_reply(base, store)
  assert.deepEqual(publish_reply({ ...base, text: `  ${base.text} ` }, store), first)
  assert.equal(store.size, 1)
  assert.throws(() => publish_reply({ ...base, text: "Outro texto." }, store), ReplyConflictError)
  assert.equal(store.get([...store.keys()][0])?.text, base.text)
})

Deno.test("T-009 · timeout depois da escrita: reconciliação acha a resposta e repetir não duplica", () => {
  const store: GoogleReplyStore = new Map()
  assert.throws(() => publish_reply({ ...base, outcome: "timeout_after_write" }, store), ReviewFetchTimeoutError)
  const found = get_reply({ connection, review_external_id: base.review_external_id }, store)
  assert.equal(found.text, base.text)
  assert.deepEqual(publish_reply(base, store), found)
  assert.equal(store.size, 1)
})

Deno.test("T-009 · timeout antes da escrita: nada encontrado, nova tentativa publica", () => {
  const store: GoogleReplyStore = new Map()
  assert.throws(() => publish_reply({ ...base, outcome: "timeout_before_write" }, store), ReviewFetchTimeoutError)
  assert.throws(() => get_reply({ connection, review_external_id: base.review_external_id }, store), ReplyNotFoundError)
  assert.equal(publish_reply(base, store).review_external_id, base.review_external_id)
})

Deno.test("02-02 · avaliação inexistente ou anterior à conexão não recebe resposta", () => {
  const store: GoogleReplyStore = new Map()
  // google-sim-001 was published before connected_at.
  for (const review_external_id of ["nao-existe", "google-sim-001"]) {
    assert.throws(() => publish_reply({ ...base, review_external_id }, store), ReplyNotFoundError)
  }
  assert.equal(store.size, 0)
})

Deno.test("02-02 · token, conta, cota e falhas do canal não gravam resposta", () => {
  const store: GoogleReplyStore = new Map()
  const cases: [Partial<typeof connection>, unknown][] = [
    [{ access_token: "expired" }, TokenExpiredError],
    [{ access_token: "outro" }, InvalidTokenError],
    [{ external_account_id: "outra-conta" }, InsufficientScopeError],
    [{ commerce_id: "outro-comercio" }, ReviewContractError],
  ]
  for (const [change, error] of cases) {
    assert.throws(() => publish_reply({ ...base, connection: { ...connection, ...change } }, store), error as never)
  }
  assert.throws(() => publish_reply({ ...base, outcome: "token_expired" }, store), TokenExpiredError)
  assert.throws(() => publish_reply({ ...base, outcome: "rate_limited" }, store), RateLimitedError)
  assert.throws(() => publish_reply({ ...base, outcome: "server_error" }, store), ReviewFetchError)
  assert.throws(() => publish_reply({ ...base, text: "   " }, store), ReviewContractError)
  assert.throws(() => publish_reply({ ...base, text: "á".repeat(2049) }, store), ReviewContractError)
  assert.equal(store.size, 0)
})
