import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  canEditOrDeleteState, canReconcileResponse, createManualResponse, createResponseArgs,
  deleteManualResponse, deleteResponseArgs, editManualResponse, editResponseArgs,
  invokeResponseAction, loadResponsesForReviews, publishOutcomeMessage, responseErrorMessage,
  runPublishOrReconcile, runResponseMutation, syncPageResponses, validateResponseBody,
} from './responses'
import { ReviewResponseView } from './ReviewResponsePanel'

const perms = over => ({
  view_reviews: true,
  write_responses: false,
  publish_responses: false,
  edit_responses: false,
  delete_responses: false,
  configure_automation: false,
  ...over,
})

const sampleResponse = over => ({
  id: 'resp-1',
  commerce_id: 'c1',
  review_id: 'rev-1',
  channel: 'google',
  body: 'Obrigado pela avaliação!',
  origin: 'human',
  status: 'ready',
  version: 2,
  external_reply_id: null,
  last_error_code: null,
  published_at: null,
  deleted_at: null,
  created_at: '2026-12-17T01:00:00Z',
  updated_at: '2026-12-17T01:00:00Z',
  ...over,
})

test('03-05 · 03-08 · valida corpo até 4096 bytes e estados editáveis/reconciliáveis', () => {
  expect(validateResponseBody('   ').ok).toBe(false)
  expect(validateResponseBody('a'.repeat(4097)).ok).toBe(false)
  expect(validateResponseBody('  Obrigado!  ')).toEqual({ ok: true, value: 'Obrigado!' })

  expect(canEditOrDeleteState('ready')).toBe(true)
  expect(canEditOrDeleteState('temporary_failure')).toBe(true)
  expect(canEditOrDeleteState('published')).toBe(false)
  expect(canEditOrDeleteState('publishing')).toBe(false)

  expect(canReconcileResponse(sampleResponse({ origin: 'human', status: 'uncertain_result' }))).toBe(true)
  expect(canReconcileResponse(sampleResponse({ origin: 'ai', status: 'uncertain_result' }))).toBe(false)
  expect(canReconcileResponse(sampleResponse({ origin: 'human', status: 'ready' }))).toBe(false)
})

test('03-05 · 03-08 · contratos de leitura, RPCs e Edge Function response-actions', async () => {
  expect(await loadResponsesForReviews({ from: () => { throw new Error('unused') } }, 'c1', [])).toEqual({})

  const chain = result => {
    const q = {
      select: () => q,
      eq: () => q,
      in: () => q,
      order: async () => result,
    }
    return q
  }
  const map = await loadResponsesForReviews(
    {
      from: () => chain({
        data: [
          sampleResponse({ id: 'r-del', review_id: 'rev-1', status: 'deleted' }),
          sampleResponse({ id: 'r-act', review_id: 'rev-1', status: 'ready' }),
        ],
        error: null,
      }),
    },
    'c1',
    ['rev-1'],
  )
  expect(map['rev-1'].id).toBe('r-act')

  const rpcCalls = []
  const rpcClient = {
    rpc: async (name, args) => {
      rpcCalls.push([name, args])
      return { data: sampleResponse({ version: 3 }), error: null }
    },
    functions: {
      invoke: async (name, opts) => {
        rpcCalls.push([name, opts.body])
        return {
          data: {
            response_id: 'resp-1',
            version: 4,
            status: 'published',
            mode: 'simulated',
            externally_published: false,
          },
          error: null,
        }
      },
    },
  }

  expect(createResponseArgs('c1', 'rev-1', ' Olá ')).toEqual({
    p_commerce_id: 'c1', p_review_id: 'rev-1', p_body: 'Olá',
  })
  expect(editResponseArgs('c1', 'resp-1', 2, ' Editado ')).toEqual({
    p_commerce_id: 'c1', p_response_id: 'resp-1', p_expected_version: 2, p_body: 'Editado',
  })
  expect(deleteResponseArgs('c1', 'resp-1', 2)).toEqual({
    p_commerce_id: 'c1', p_response_id: 'resp-1', p_expected_version: 2,
  })

  await createManualResponse(rpcClient, 'c1', 'rev-1', 'Olá')
  await editManualResponse(rpcClient, 'c1', 'resp-1', 2, 'Editado')
  await deleteManualResponse(rpcClient, 'c1', 'resp-1', 2)
  const pub = await invokeResponseAction(rpcClient, {
    action: 'publish', commerce_id: 'c1', response_id: 'resp-1', expected_version: 3,
  })
  expect(pub.externally_published).toBe(false)
  expect(rpcCalls.map(c => c[0])).toEqual([
    'create_response', 'edit_response', 'delete_response', 'response-actions',
  ])

  // Erro HTTP da Edge Function com context.json().
  const failClient = {
    functions: {
      invoke: async () => ({
        data: null,
        error: { context: { json: async () => ({ error_code: '40001' }) } },
      }),
    },
  }
  await expect(invokeResponseAction(failClient, {
    action: 'reconcile', commerce_id: 'c1', response_id: 'resp-1',
  })).rejects.toEqual({ error_code: '40001' })
})

test('03-05 · FR-03/FR-04/D-008 · permissões independentes e estados visíveis na UI', () => {
  const noWrite = renderToStaticMarkup(
    <ReviewResponseView
      response={null}
      permissions={perms({ publish_responses: true })}
      draft=""
      editing={false}
      busy={false}
      conflict={false}
      message=""
      onDraftChange={() => {}}
      onStartEdit={() => {}}
      onCancelEdit={() => {}}
      onCreate={() => {}}
      onSaveEdit={() => {}}
      onDelete={() => {}}
      onPublish={() => {}}
      onReconcile={() => {}}
      onReload={() => {}}
    />,
  )
  expect(noWrite).not.toContain('Salvar resposta')
  expect(noWrite).toContain('não tem permissão para escrever')

  const publishOnly = renderToStaticMarkup(
    <ReviewResponseView
      response={sampleResponse({ status: 'ready' })}
      permissions={perms({ publish_responses: true })}
      draft=""
      editing={false}
      busy={false}
      conflict={false}
      message=""
      onDraftChange={() => {}}
      onStartEdit={() => {}}
      onCancelEdit={() => {}}
      onCreate={() => {}}
      onSaveEdit={() => {}}
      onDelete={() => {}}
      onPublish={() => {}}
      onReconcile={() => {}}
      onReload={() => {}}
    />,
  )
  expect(publishOnly).toContain('Publicar resposta')
  expect(publishOnly).not.toContain('Editar resposta')
  expect(publishOnly).not.toContain('Apagar resposta')

  const published = renderToStaticMarkup(
    <ReviewResponseView
      response={sampleResponse({ status: 'published' })}
      permissions={perms({ edit_responses: true, delete_responses: true, publish_responses: true })}
      draft=""
      editing={false}
      busy={false}
      conflict={false}
      message=""
      onDraftChange={() => {}}
      onStartEdit={() => {}}
      onCancelEdit={() => {}}
      onCreate={() => {}}
      onSaveEdit={() => {}}
      onDelete={() => {}}
      onPublish={() => {}}
      onReconcile={() => {}}
      onReload={() => {}}
    />,
  )
  expect(published).toContain('Confirmada (modo simulado)')
  expect(published).toContain('indisponíveis para este canal')
  expect(published).not.toContain('Editar resposta')
  expect(published).not.toContain('Apagar resposta')

  const uncertain = renderToStaticMarkup(
    <ReviewResponseView
      response={sampleResponse({ status: 'uncertain_result', origin: 'human' })}
      permissions={perms({ publish_responses: true })}
      draft=""
      editing={false}
      busy={false}
      conflict
      message="Publicação ainda não confirmada"
      onDraftChange={() => {}}
      onStartEdit={() => {}}
      onCancelEdit={() => {}}
      onCreate={() => {}}
      onSaveEdit={() => {}}
      onDelete={() => {}}
      onPublish={() => {}}
      onReconcile={() => {}}
      onReload={() => {}}
    />,
  )
  expect(uncertain).toContain('Publicação ainda não confirmada')
  expect(uncertain).toContain('Consultar confirmação')
  expect(uncertain).toContain('Recarregar resposta')
})

test('03-05 · T-011 · mensagens de desfecho, erros, conflito 40001 e trava', async () => {
  expect(publishOutcomeMessage({
    response_id: 'r1', version: 2, status: 'published', mode: 'simulated', externally_published: false,
  })).toContain('modo simulado')
  expect(publishOutcomeMessage({
    response_id: 'r1', version: 2, status: 'uncertain_result', mode: 'simulated', externally_published: false,
  })).toContain('não confirmada')
  expect(responseErrorMessage({ code: '42501' })).toContain('permissão')
  expect(responseErrorMessage({ error_code: '40001' })).toContain('alterada por outra pessoa')
  expect(responseErrorMessage({ error_code: '0A000' })).toContain('indisponível')
  expect(responseErrorMessage({ error_code: '55000' })).toContain('andamento')
  expect(responseErrorMessage({ error_code: 'reservation_unavailable', recovery_action: 'reconcile' }))
    .toContain('Consultar confirmação')

  const state = { busy: false, message: '', conflict: false, saved: 0, reloads: 0, calls: 0 }
  const io = {
    setBusy: b => { state.busy = b },
    setMessage: m => { state.message = m },
    setConflict: c => { state.conflict = c },
    onResponse: () => { state.saved += 1 },
    reload: async () => { state.reloads += 1 },
  }

  expect(await runResponseMutation(
    { current: false },
    io,
    async () => { throw { code: '40001' } },
    'ok',
  )).toBe(false)
  expect([state.conflict, state.busy, state.saved]).toEqual([true, false, 0])

  let resolvePublish
  const publishPromise = new Promise(resolve => { resolvePublish = resolve })
  const lock = { current: false }
  const first = runPublishOrReconcile(
    lock,
    io,
    () => { state.calls += 1; return publishPromise },
  )
  expect(await runPublishOrReconcile(lock, io, () => { state.calls += 1; return publishPromise }))
    .toBe(false)
  resolvePublish({
    response_id: 'r1', version: 3, status: 'uncertain_result', mode: 'simulated', externally_published: false,
  })
  expect(await first).toBe(false)
  expect([state.calls, state.reloads, state.busy, lock.current]).toEqual([1, 1, false, false])
  expect(state.message).toContain('não confirmada')
})

test('03-05 · revisão #103 · falha ao carregar respostas bloqueia criação e exibe erro explícito', async () => {
  const failingClient = {
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        in: () => q,
        order: async () => ({ data: null, error: { code: '42501' } }),
      }
      return q
    },
  }
  const failResult = await syncPageResponses(failingClient, 'c1', ['rev-1'])
  expect(failResult).toEqual({
    ok: false,
    error: 'Você não tem permissão para esta ação.',
  })

  const okClient = {
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        in: () => q,
        order: async () => ({ data: [], error: null }),
      }
      return q
    },
  }
  const okResult = await syncPageResponses(okClient, 'c1', ['rev-1'])
  expect(okResult.ok).toBe(true)
  if (okResult.ok) {
    expect(okResult.knownIds.has('rev-1')).toBe(true)
    expect(okResult.byReview).toEqual({})
  }

  // Com responseKnown=false, a tela exibe o erro e "Recarregar resposta", sem oferecer "Salvar resposta".
  const unknownHtml = renderToStaticMarkup(
    <ReviewResponseView
      response={null}
      responseKnown={false}
      responseLoadError="Não foi possível concluir a operação. Tente novamente."
      permissions={perms({ write_responses: true, edit_responses: true, publish_responses: true })}
      draft=""
      editing={false}
      busy={false}
      conflict={false}
      message=""
      onDraftChange={() => {}}
      onStartEdit={() => {}}
      onCancelEdit={() => {}}
      onCreate={() => {}}
      onSaveEdit={() => {}}
      onDelete={() => {}}
      onPublish={() => {}}
      onReconcile={() => {}}
      onReload={() => {}}
    />,
  )
  expect(unknownHtml).toContain('Não foi possível concluir a operação')
  expect(unknownHtml).toContain('Recarregar resposta')
  expect(unknownHtml).not.toContain('Salvar resposta')
  expect(unknownHtml).not.toContain('Escrever resposta manual')
})
