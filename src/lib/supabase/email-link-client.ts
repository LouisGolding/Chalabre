import { createClient } from '@supabase/supabase-js'

// Le client habituel (PKCE) exige que le lien reçu par e-mail soit ouvert
// dans le navigateur qui l'a demandé : sur mobile, l'appli mail ouvre
// souvent le sien et le lien échoue. En flux "implicit", la session arrive
// dans l'URL de /auth/confirm, quel que soit le navigateur.
export function createEmailLinkClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: {
      flowType: 'implicit',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'labatisse-email-link',
    },
  })
}
