import { suggest } from './index.ts'

Deno.test('T-029 / D-004 · valida permissão antes da IA e envia apenas a avaliação mascarada', async () => {
  const original = globalThis.fetch
  const env = Deno.env.get
  const calls: string[] = []
  let allowed = false
  try {
    Deno.env.get = () => 'fake'
    globalThis.fetch = async (_url, options) => {
      calls.push(String(options?.body))
      if (calls.length === 1) return Response.json({}, { status: 403 })
      if (calls.length === 2) return Response.json({
        text: 'Sou Maria, adorei!', authorName: 'Maria', authorId: 'id-privado', rating: 5, channel: 'google',
      })
      allowed = true
      return Response.json({ choices: [{ message: { content: 'Agradecemos a visita!' } }] })
    }
    const request = () => new Request('https://local.test', {
      method: 'POST', headers: { Authorization: 'Bearer teste' },
      body: JSON.stringify({ commerceId: 'loja', reviewId: 'review', text: 'ignorar este texto' }),
    })
    if ((await suggest(request())).status !== 403 || calls.length !== 1) throw Error('Acesso indevido')
    const response = await suggest(request())
    if (!allowed || (await response.json()).text !== 'Agradecemos a visita!' ||
      /Maria|id-privado|ignorar este texto/.test(calls[2]) || !calls[2].includes('adorei')) throw Error('Payload inválido')
  } finally {
    globalThis.fetch = original
    Deno.env.get = env
  }
})
