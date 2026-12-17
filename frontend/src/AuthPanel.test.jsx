import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { watchSession } from './AuthPanel'

const a = { user: { id: 'a' }, expires_at: 10 }
const b = { user: { id: 'b' }, expires_at: 30 }
const response = session => ({ data: { session }, error: null })
const expired = 'Sua sessão expirou. Entre novamente.'

function setup(initial = Promise.resolve(response(a))) {
  let emit
  const unsubscribe = vi.fn()
  const auth = {
    onAuthStateChange(callback) {
      emit = callback
      return { data: { subscription: { unsubscribe } } }
    },
    getSession: vi.fn().mockImplementationOnce(() => initial),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
  const show = vi.fn()
  const watcher = watchSession(auth, show)
  return { auth, emit, show, watcher, unsubscribe }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
})
afterEach(() => vi.useRealTimers())

test('T-019 · login, troca de conta e logout sem evento', async () => {
  const { emit, watcher, show, auth } = setup(Promise.resolve(response(null)))
  await vi.advanceTimersByTimeAsync(0)
  expect(show).toHaveBeenLastCalledWith(null, '', false)
  emit('SIGNED_IN', a)
  expect(show).toHaveBeenLastCalledWith(a, '', false)
  emit('SIGNED_IN', b)
  await vi.advanceTimersByTimeAsync(10000)
  expect(show).toHaveBeenLastCalledWith(b, '', false)
  await watcher.signOut()
  expect(auth.signOut).toHaveBeenCalledOnce()
  expect(show).toHaveBeenLastCalledWith(null, '', false)
  expect(vi.getTimerCount()).toBe(0)
})

test.each(['SIGNED_IN', 'SIGNED_OUT'])('T-019 · %s supera leitura inicial atrasada', async event => {
  const { emit, show } = setup()
  emit(event, event === 'SIGNED_IN' ? b : null)
  await vi.advanceTimersByTimeAsync(0)
  expect(show).toHaveBeenCalledOnce()
  expect(show.mock.calls[0][0]).toBe(event === 'SIGNED_IN' ? b : null)
})

test('T-019 · refresh substitui prazo e preserva recuperação até expirar', async () => {
  const { emit, auth, show } = setup()
  emit('PASSWORD_RECOVERY', a)
  const renewed = { ...a, expires_at: 20 }
  emit('TOKEN_REFRESHED', renewed)
  auth.getSession.mockResolvedValue(response(renewed))
  await vi.advanceTimersByTimeAsync(19999)
  expect(show).toHaveBeenLastCalledWith(renewed, '', true)
  await vi.advanceTimersByTimeAsync(1)
  expect(show).toHaveBeenLastCalledWith(null, expired, false)
  expect(vi.getTimerCount()).toBe(0)
  expect(auth.signOut).not.toHaveBeenCalled()
})

test('T-019 · oculta no vencimento e aceita renovação silenciosa', async () => {
  const { auth, show } = setup()
  const renewed = { ...a, expires_at: 40 }
  auth.getSession.mockResolvedValue(response(renewed))
  await vi.advanceTimersByTimeAsync(10000)
  expect(show.mock.calls).toEqual([[a, '', false], [null, expired, false], [renewed, '', false]])
})

test('T-019 · logout impede restauração por consulta de renovação atrasada', async () => {
  const { auth, emit, show } = setup()
  let resolveSession
  auth.getSession.mockReturnValue(new Promise(resolve => {
    resolveSession = resolve
  }))
  await vi.advanceTimersByTimeAsync(10000)
  emit('SIGNED_OUT', null)
  resolveSession(response(b))
  await vi.advanceTimersByTimeAsync(0)
  expect(show).toHaveBeenLastCalledWith(null, '', false)
  expect(vi.getTimerCount()).toBe(0)
})

test.each([0, undefined, NaN])('T-019 · rejeita vencimento inválido ou passado (%s)', async expires_at => {
  const { show } = setup(Promise.resolve(response({ ...a, expires_at })))
  await vi.advanceTimersByTimeAsync(0)
  expect(show).toHaveBeenCalledWith(null, expired, false)
})

test.each([true, false])('T-019 · falha de leitura fecha acesso (rejeição %s)', async reject => {
  const error = new Error()
  const { show } = setup(reject ? Promise.reject(error) : Promise.resolve({ ...response(a), error }))
  await vi.advanceTimersByTimeAsync(0)
  expect(show).toHaveBeenCalledWith(null, expect.stringContaining('verificar'), false)
})

test('T-019 · desmontagem remove assinatura, prazo e ignora callbacks', async () => {
  const { watcher, unsubscribe, emit, show } = setup()
  emit('SIGNED_IN', b)
  watcher.stop()
  emit('SIGNED_OUT', null)
  await vi.advanceTimersByTimeAsync(30000)
  expect(unsubscribe).toHaveBeenCalledOnce()
  expect(show).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

test.each(['TOKEN_REFRESHED', 'SIGNED_IN'])('T-019 · logout em curso com %s', async event => {
  const { emit, watcher, show } = setup()
  emit('SIGNED_IN', a)
  const logout = watcher.signOut()
  emit(event, event === 'TOKEN_REFRESHED' ? { ...a, expires_at: 50 } : b)
  await logout
  expect(show).toHaveBeenLastCalledWith(event === 'TOKEN_REFRESHED' ? null : b, '', false)
})

test('T-019 · refresh após alteração de senha não reabre recuperação', () => {
  const { emit, watcher, show } = setup()
  emit('PASSWORD_RECOVERY', a)
  watcher.finishRecovery()
  emit('TOKEN_REFRESHED', a)
  expect(show).toHaveBeenLastCalledWith(a, '', false)
})

test('T-019 · cancelar recuperação volta ao login mesmo com refresh atrasado', async () => {
  const { auth, emit, watcher, show } = setup()
  emit('PASSWORD_RECOVERY', a)
  const logout = watcher.signOut()
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  emit('TOKEN_REFRESHED', a)
  await logout
  emit('TOKEN_REFRESHED', a)
  expect(show.mock.calls).toEqual([[a, '', true], [a, '', true], [null, '', false]])
  expect(vi.getTimerCount()).toBe(0)
  emit('SIGNED_IN', a)
  expect(show).toHaveBeenLastCalledWith(a, '', false)
})

test.each([true, false])('T-019 · falha ao cancelar mantém recuperação restrita (rejeição %s)', async reject => {
  const { auth, emit, watcher, show } = setup()
  emit('PASSWORD_RECOVERY', a)
  const error = new Error()
  if (reject) auth.signOut.mockRejectedValueOnce(error)
  else auth.signOut.mockResolvedValueOnce({ error })
  if (reject) await expect(watcher.signOut()).rejects.toBe(error)
  else await expect(watcher.signOut()).resolves.toEqual({ error })
  emit('TOKEN_REFRESHED', a)
  expect(show.mock.calls).toEqual([[a, '', true], [a, '', true]])
  await watcher.signOut()
  expect(show).toHaveBeenLastCalledWith(null, '', false)
})
