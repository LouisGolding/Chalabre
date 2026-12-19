'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

// Arrivée des liens envoyés par e-mail (inscription, mot de passe oublié),
// voir createEmailLinkClient. La session est dans le fragment de l'URL, que
// seul le navigateur peut lire.
async function openSession(): Promise<string> {
  const fragment = new URLSearchParams(window.location.hash.slice(1))
  const query = new URLSearchParams(window.location.search)
  const access_token = fragment.get('access_token')
  const refresh_token = fragment.get('refresh_token')
  if (!access_token || !refresh_token) return '/auth/login?error=otp'

  const { error } = await createClient().auth.setSession({ access_token, refresh_token })
  if (error) return '/auth/login?error=exchange'
  return query.get('next') === '/auth/update-password' ? '/auth/update-password' : '/dashboard'
}

export default function ConfirmPage() {
  useEffect(() => {
    void openSession().then((destination) => window.location.replace(destination))
  }, [])

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <p role="status" className="text-sm text-muted-foreground">Vérification du lien…</p>
    </div>
  )
}
