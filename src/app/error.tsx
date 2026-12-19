'use client'

import { useEffect } from 'react'

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold text-foreground">Le site ne répond pas</h1>
      <p className="text-sm text-muted-foreground">Vos données ne sont pas perdues. Réessayez dans un instant.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background"
      >
        Réessayer
      </button>
    </div>
  )
}
