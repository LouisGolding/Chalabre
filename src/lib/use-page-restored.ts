import { useEffect } from 'react'

// Retour arrière depuis Stripe ou Google : le navigateur peut ressortir la
// page de son cache telle qu'il l'avait quittée, bouton encore en
// chargement.
export function usePageRestored(setLoading: (loading: false) => void) {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLoading(false)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [setLoading])
}
