'use client'

import { useCallback } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { XCircle } from 'lucide-react'
import { CSBalancePayButton } from '@/components/payment/CSBalancePayButton'
import { usePageRestored } from '@/lib/use-page-restored'
import { formatCurrency } from '@/lib/utils'

const actionClass =
  'inline-flex min-h-10 items-center justify-center rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800'

// `csIds` : contributions séjour refusées. Les cotisations mensuelles se
// règlent une par une depuis "Mes paiements".
export function PaymentFailedBanner({ amount, csIds }: { amount: number; csIds: string[] }) {
  const pathname = usePathname()
  const router = useRouter()
  // Retour arrière depuis Stripe : la page gardée en cache ignore le refus.
  usePageRestored(useCallback(() => router.refresh(), [router]))

  if (amount === 0 || pathname.startsWith('/dashboard/paiement/')) return null

  return (
    <div role="alert" className="mt-4 mb-6 flex max-w-2xl gap-3 rounded-xl border-2 border-red-600 bg-red-50 p-4 text-red-900">
      <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" aria-hidden="true" />
      <div className="space-y-2">
        <p className="text-lg font-semibold">Votre paiement de {formatCurrency(amount)} n’est pas passé.</p>
        <p className="text-sm">
          Votre banque l’a refusé ou ne l’a pas confirmé. Votre séjour reste au planning, mais il n’est pas payé. Réessayez
          et validez la demande dans l’application de votre banque, ou utilisez une autre carte.
        </p>
        {csIds.length > 0 ? (
          <CSBalancePayButton ids={csIds} className={actionClass}>
            Réessayer le paiement
          </CSBalancePayButton>
        ) : (
          <Link href="/dashboard/mes-paiements" className={actionClass}>
            Réessayer le paiement
          </Link>
        )}
      </div>
    </div>
  )
}
