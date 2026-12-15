import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase: SupabaseClient = createClient(
  url || 'https://unconfigured.supabase.co',
  anonKey || 'unconfigured-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors'

export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/failed to fetch|network|fetch failed|load failed/i.test(message)) {
    return 'Cannot reach Supabase. Check your connection and confirm the project is not paused.'
  }
  return message || 'Something went wrong. Please try again.'
}
