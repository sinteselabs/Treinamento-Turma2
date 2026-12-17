import { configFromEnv, generateReply } from '../_shared/ai/reply.ts'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const fail = (status: number) => Response.json({ error: 'unavailable' }, { status, headers })

export async function suggest(request: Request) {
  if (request.method === 'OPTIONS') return new Response(null, { headers })
  if (request.method !== 'POST') return fail(405)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return fail(401)
  try {
    const { commerceId, reviewId, tone } = await request.json()
    if (typeof commerceId !== 'string' || (reviewId !== null && typeof reviewId !== 'string')) return fail(400)
    // T-029. PostgREST valida a sessão e as permissões antes de qualquer chamada à IA.
    const input = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/suggestion_input', {
      method: 'POST',
      headers: { authorization, apikey: Deno.env.get('SUPABASE_ANON_KEY')!, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_commerce_id: commerceId, p_review_id: reviewId }),
    })
    const review = await input.json()
    if (!input.ok) return fail(review.code === '54000' ? 429 : 403)
    const style = (reviewId === null ? tone : review.tone) || 'cordial'
    if (typeof style !== 'string') return fail(400)
    const reply = await generateReply(review, style, configFromEnv())
    return reply.status === 'ready' ? Response.json({ text: reply.text }, { headers }) : fail(422)
  } catch {
    return fail(503)
  }
}

if (import.meta.main) Deno.serve(suggest)
