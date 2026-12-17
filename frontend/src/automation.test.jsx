import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import {
  automationErrorMessage, hasAnySelection, loadAutomationConfig, normalizeCriteria,
  runReloadAutomation, runSaveAutomation, saveAutomationConfig, saveConfigArgs,
  submitAutomationConfig, updateRating, updateRecommendation, validateTone,
} from './automation'
import { AutomationForm } from './AutomationScreen'

const sampleDraft = over => ({
  enabled: false,
  selection_criteria: {
    ratings: [4, 5],
    recommendation_types: ['positive'],
    include_without_text: false,
  },
  default_tone: 'cordial',
  ...over,
})

test('03-06 · 03-09 · distingue não configurada, critérios válidos e inválidos', () => {
  expect(normalizeCriteria({})).toEqual({
    criteria: { ratings: [], recommendation_types: [], include_without_text: false },
    status: 'unconfigured',
  })
  expect(normalizeCriteria({
    ratings: [5, 4, 5],
    recommendation_types: ['negative', 'positive'],
    include_without_text: true,
  })).toEqual({
    criteria: {
      ratings: [4, 5],
      recommendation_types: ['positive', 'negative'],
      include_without_text: true,
    },
    status: 'ok',
  })
  expect(normalizeCriteria({
    ratings: [6], recommendation_types: [], include_without_text: false,
  }).status).toBe('invalid')
  expect(normalizeCriteria({
    ratings: [5], recommendation_types: [], include_without_text: false, extra: 1,
  }).status).toBe('invalid')
})

test('03-06 · 03-09 · valida tom padrão com acentos, NFC e limites conforme SQL', () => {
  expect(validateTone('   ')).toEqual({ ok: true, value: null })
  expect(validateTone('descontraído')).toEqual({ ok: true, value: 'descontraído' })
  // Acento decomposto (NFD) normalizado para NFC antes da regex.
  expect(validateTone('descontrai\u0301do')).toEqual({ ok: true, value: 'descontraído' })
  expect(validateTone(' cordial-acolhedor ')).toEqual({ ok: true, value: 'cordial-acolhedor' })
  expect(validateTone('educado e breve')).toEqual({ ok: true, value: 'educado e breve' })
  expect(validateTone('x'.repeat(30))).toEqual({ ok: true, value: 'x'.repeat(30) })
  expect(validateTone('x'.repeat(31)).ok).toBe(false)
  expect(validateTone('cordial!').ok).toBe(false)
  expect(validateTone('tom 2').ok).toBe(false)
  expect(validateTone('<b>cordial</b>').ok).toBe(false)
})

test('03-06 · marcar e desmarcar atualiza notas e recomendações corretamente', () => {
  const start = sampleDraft()
  const removedRating = updateRating(start, 4, false)
  expect(removedRating.selection_criteria.ratings).toEqual([5])
  expect(updateRating(removedRating, 3, true).selection_criteria.ratings).toEqual([5, 3])
  const addedRec = updateRecommendation(start, 'negative', true)
  expect(addedRec.selection_criteria.recommendation_types).toEqual(['positive', 'negative'])
  expect(updateRecommendation(addedRec, 'positive', false).selection_criteria.recommendation_types)
    .toEqual(['negative'])
})

test('03-06 · lê e salva pelo contrato de automation_configs e save_automation_config', async () => {
  const calls = []
  const client = {
    from: table => {
      const chain = {
        select: cols => { calls.push(`${table}.select=${cols}`); return chain },
        eq: (col, val) => { calls.push(`${table}.${col}=${val}`); return chain },
        maybeSingle: async () => ({
          data: {
            enabled: true,
            selection_criteria_json: {
              ratings: [4, 5],
              recommendation_types: ['positive'],
              include_without_text: false,
            },
            default_tone: 'cordial',
            config_version: 2,
            updated_at: '2026-12-17T02:00:00Z',
          },
          error: null,
        }),
      }
      return chain
    },
    rpc: async (name, args) => {
      calls.push([name, args])
      return { data: 3, error: null }
    },
  }

  const loaded = await loadAutomationConfig(client, 'c1')
  expect(loaded).toMatchObject({
    enabled: true,
    default_tone: 'cordial',
    config_version: 2,
    config_status: 'ok',
  })
  expect(calls.slice(0, 2)).toEqual([
    'automation_configs.select=enabled, assisted, selection_criteria_json, default_tone, config_version, updated_at',
    'automation_configs.commerce_id=c1',
  ])

  const args = saveConfigArgs('c1', 2, sampleDraft({ enabled: true, default_tone: ' descontrai\u0301do ' }))
  expect(args).toEqual({
    p_commerce_id: 'c1',
    p_expected_version: 2,
    p_enabled: true,
    p_selection_criteria: {
      ratings: [4, 5],
      recommendation_types: ['positive'],
      include_without_text: false,
    },
    p_default_tone: 'descontraído',
  })
  expect(await saveAutomationConfig(client, 'c1', 2, sampleDraft({ enabled: true }))).toBe(3)
  expect(calls[2][0]).toBe('save_reply_preferences')

  await expect(loadAutomationConfig({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
    }),
  }, 'c1')).rejects.toEqual({ code: 'P0002' })
})

test('03-06 · T-012 · mapeia erros de permissão, versão, validação e sessão para pt-BR', () => {
  expect(automationErrorMessage(null)).toBe('')
  expect(automationErrorMessage({ code: '42501' })).toContain('permissão')
  expect(automationErrorMessage({ code: '40001' })).toContain('versão atual')
  expect(automationErrorMessage({ code: '28000' })).toContain('sessão expirou')
  expect(automationErrorMessage({ code: 'P0002' })).toContain('não encontrada')
  expect(automationErrorMessage({ code: '22023', message: 'Invalid tone' })).toContain('30 caracteres')
  expect(automationErrorMessage({ code: '22023', message: 'Invalid ratings' })).toContain('critérios')
  expect(automationErrorMessage({}, 'load')).toContain('carregar')
  expect(automationErrorMessage({}, 'save')).toContain('salvar')
})

test('03-06 · formulário mostra estado inicial, inválido, travas, erro de tom e avisos', () => {
  const unconfigured = renderToStaticMarkup(
    <AutomationForm
      draft={sampleDraft({
        enabled: true,
        selection_criteria: { ratings: [], recommendation_types: [], include_without_text: false },
        default_tone: '',
      })}
      version={1}
      configStatus="unconfigured"
      updatedAt={null}
      busy={false}
      toneError={false}
      conflict={false}
      reloadFailed={false}
      message=""
      onChange={() => {}}
      onSave={() => {}}
      onReload={() => {}}
    />,
  )
  expect(unconfigured).toContain('aria-labelledby="pagina-titulo"')
  expect(unconfigured).not.toContain('<h4')
  expect(unconfigured).toContain('Ainda não configurada')
  expect(unconfigured).toContain('até 30 caracteres')
  expect(unconfigured).toContain('Notas do Google que entram na automação')
  expect(unconfigured.match(/type="checkbox"/g)).toHaveLength(8)
  expect(unconfigured).toContain('nenhuma avaliação entrará na automação')
  expect(unconfigured).toContain('Receber sugestões da IA')
  expect(unconfigured).toContain('modo simulado')
  expect(hasAnySelection({ ratings: [], recommendation_types: [], include_without_text: true })).toBe(false)

  const invalidTone = renderToStaticMarkup(
    <AutomationForm
      draft={sampleDraft({ default_tone: 'tom 2' })}
      version={2}
      configStatus="invalid"
      updatedAt={null}
      busy={false}
      toneError
      conflict
      reloadFailed={false}
      message="Outra pessoa alterou"
      onChange={() => {}}
      onSave={() => {}}
      onReload={() => {}}
    />,
  )
  expect(invalidTone).toContain('Critérios inválidos no servidor')
  expect(invalidTone).toContain('aria-invalid="true"')
  expect(invalidTone).toContain('aria-describedby="automacao-status"')
  expect(invalidTone).toContain('Carregar configuração atual')

  const busyConflict = renderToStaticMarkup(
    <AutomationForm
      draft={sampleDraft({ enabled: true })}
      version={2}
      configStatus="ok"
      updatedAt="2026-12-17T02:00:00Z"
      busy
      toneError={false}
      conflict
      reloadFailed={false}
      message="Salvando…"
      onChange={() => {}}
      onSave={() => {}}
      onReload={() => {}}
    />,
  )
  expect(busyConflict).toContain('aria-disabled="true"')
  expect(busyConflict).toContain('aria-busy="true"')
  expect(busyConflict).not.toContain('Carregar configuração atual')
})

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}
const flush = () => new Promise(done => setTimeout(done, 0))

test('03-06 · envio usa versão carregada, trava recarga, trata 40001 e falha na releitura', async () => {
  const mkState = () => ({
    busy: false, message: '', toneError: false, conflict: false, reloadFailed: false,
    version: 5, reloaded: 0, calls: 0, toneFocused: 0, conflictFocused: 0,
  })
  const makeIO = (state, reloadFn) => ({
    setBusy: b => { state.busy = b },
    setMessage: m => { state.message = m },
    setToneError: t => { state.toneError = t },
    setConflict: c => { state.conflict = c },
    setReloadFailed: r => { state.reloadFailed = r },
    onSaved: v => { state.version = v },
    reload: reloadFn,
    onReloaded: cfg => { state.reloaded += 1; state.version = cfg.config_version },
    onToneError: () => { state.toneFocused += 1 },
    onConflict: () => { state.conflictFocused += 1 },
  })

  // Envia a versão carregada (p_expected_version: 5).
  const sentArgs = []
  const fakeClient = {
    rpc: async (_name, args) => { sentArgs.push(args); return { data: 6, error: null } },
  }
  const sSubmit = mkState()
  expect(await submitAutomationConfig(
    { current: false },
    fakeClient,
    'c1',
    5,
    sampleDraft({ enabled: true }),
    makeIO(sSubmit, async () => ({
      ...sampleDraft({ enabled: true }),
      config_version: 6,
      updated_at: null,
      config_status: 'ok',
    })),
  )).toBe(true)
  expect(sentArgs[0].p_expected_version).toBe(5)
  expect(sSubmit.version).toBe(6)

  // Tom inválido não chama RPC e marca foco/erro no campo.
  const sInvalid = mkState()
  expect(await runSaveAutomation({ current: false }, makeIO(sInvalid, async () => null),
    sampleDraft({ default_tone: 'tom 2' }), async () => { sInvalid.calls += 1; return 2 })).toBe(false)
  expect([sInvalid.calls, sInvalid.toneError, sInvalid.toneFocused]).toEqual([0, true, 1])

  // Conflito 40001 sinaliza recarga sem avançar versão e foca ação de recarga.
  const sConflict = mkState()
  const okConflict = await runSaveAutomation({ current: false }, makeIO(sConflict, async () => null),
    sampleDraft(), async () => { throw { code: '40001' } })
  expect([okConflict, sConflict.conflict, sConflict.conflictFocused, sConflict.version, sConflict.busy])
    .toEqual([false, true, 1, 5, false])

  // Durante a recarga manual, busy e lock bloqueiam salvamento concorrente.
  const sReload = mkState()
  sReload.conflict = true
  const reloadPending = deferred()
  const reloadLock = { current: false }
  const reloadRun = runReloadAutomation(reloadLock, makeIO(sReload, () => reloadPending.promise))
  expect(sReload.busy).toBe(true)
  expect(await runSaveAutomation(reloadLock, makeIO(sReload, () => reloadPending.promise),
    sampleDraft(), async () => { sReload.calls += 1; return 9 })).toBe(false)
  expect(sReload.calls).toBe(0)
  reloadPending.resolve({
    ...sampleDraft(), config_version: 8, updated_at: null, config_status: 'ok',
  })
  expect(await reloadRun).toBe(true)
  expect([sReload.busy, sReload.conflict, sReload.version]).toEqual([false, false, 8])

  // Trava impede segundo envio durante RPC e releitura; falha na releitura mantém versão confirmada.
  const sLock = mkState()
  const rpc = deferred()
  const reload = deferred()
  const lock = { current: false }
  const first = runSaveAutomation(lock, makeIO(sLock, () => reload.promise),
    sampleDraft({ enabled: true }), () => { sLock.calls += 1; return rpc.promise })
  expect(await runSaveAutomation(lock, makeIO(sLock, () => reload.promise),
    sampleDraft({ enabled: true }), () => { sLock.calls += 1; return rpc.promise })).toBe(false)
  rpc.resolve(6)
  await flush()
  expect([sLock.version, sLock.busy]).toEqual([6, true])
  expect(await runSaveAutomation(lock, makeIO(sLock, () => reload.promise),
    sampleDraft({ enabled: true }), () => { sLock.calls += 1; return rpc.promise })).toBe(false)
  reload.reject(new Error('timeout'))
  expect(await first).toBe(true)
  expect([sLock.calls, sLock.version, sLock.reloadFailed, sLock.busy, lock.current])
    .toEqual([1, 6, true, false, false])
})

test('UI/UX · automação mostra resumo da regra, badge de estado e sugestões clicáveis de tom', () => {
  const activePage = renderToStaticMarkup(
    <AutomationForm
      draft={sampleDraft({ enabled: true, default_tone: 'cordial' })}
      version={3}
      configStatus="ok"
      updatedAt="2026-12-17T02:00:00Z"
      busy={false}
      toneError={false}
      conflict={false}
      reloadFailed={false}
      message=""
      onChange={() => {}}
      onSave={() => {}}
      onReload={() => {}}
    />,
  )
  expect(activePage).toContain('Automação ativa')
  expect(activePage).toContain('Regra ativa: responder Google (4, 5★) e Facebook (positivas), somente com texto, em tom cordial.')
  expect(activePage).toContain('aria-pressed="true" aria-disabled="false">cordial</button>')
  expect(activePage).toContain('aria-pressed="false" aria-disabled="false">formal</button>')
})
