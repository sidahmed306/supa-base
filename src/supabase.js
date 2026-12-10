import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)

// Appelle l'Edge Function et remonte une erreur lisible
export async function callVideoMind(body) {
  const { data, error } = await supabase.functions.invoke('video-mind', { body })
  if (error) {
    let message = error.message
    try {
      message = (await error.context.json()).error ?? message
    } catch {
      // pas de détail disponible
    }
    throw new Error(message)
  }
  return data
}
