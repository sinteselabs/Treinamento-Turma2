// 04-04: shared by the automation functions. Only the Cron (secret in Vault) may call them;
// the service key stays inside the function and is used only for these RPCs.

/** Constant-time check of `Authorization: Bearer <AUTOMATION_CRON_SECRET>`; fails closed when unset. */
export function authorized(request: Request, secret = Deno.env.get('AUTOMATION_CRON_SECRET')): boolean {
  if (!secret) return false
  const given = new TextEncoder().encode(request.headers.get('Authorization') ?? '')
  const expected = new TextEncoder().encode(`Bearer ${secret}`)
  let diff = given.length ^ expected.length
  for (let i = 0; i < expected.length; i++) diff |= (given[i] ?? 0) ^ expected[i]
  return diff === 0
}

export async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('supabase_env_missing')
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!response.ok) throw new Error(`rpc_${name}_${response.status}`)
  return await response.json()
}

export function unauthorized(): Response {
  return Response.json({ error: 'unauthorized' }, { status: 401 })
}
