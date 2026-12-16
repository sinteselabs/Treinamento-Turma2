import { createClient } from '@supabase/supabase-js'

const env = (import.meta as ImportMeta & { env: {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
} }).env
const url = env.VITE_SUPABASE_URL
const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY

// D-010: only the public project key enters the browser. Service keys stay server-side.
export const supabase = url && publishableKey
  ? createClient(url, publishableKey, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    })
  : null
