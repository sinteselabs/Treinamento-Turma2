import type { SupabaseClient } from '@supabase/supabase-js'

export async function suggestReply(client: SupabaseClient, commerceId: string, reviewId: string | null, tone?: string) {
  const { data, error } = await client.functions.invoke('suggest-reply', {
    body: { commerceId, reviewId, tone: tone?.trim() },
  })
  if (error || typeof data?.text !== 'string') throw new Error('Sugestão indisponível')
  return data.text as string
}
