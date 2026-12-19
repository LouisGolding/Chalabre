import Link from 'next/link'
import { PaymentResult, paymentActionClass } from '@/components/payment/PaymentResult'
import { CSBalancePayButton } from '@/components/payment/CSBalancePayButton'

export default async function PaiementAnnulePage({ searchParams }: { searchParams: Promise<{ cs?: string }> }) {
  const { cs } = await searchParams
  const csIds = cs ? cs.split(',') : []

  return (
    <PaymentResult
      ok={false}
      title="Le paiement n’est pas passé"
      text="Vous avez quitté la page de paiement avant la fin. Votre contribution n’est pas payée."
    >
      {csIds.length > 0 ? (
        <CSBalancePayButton ids={csIds} className={paymentActionClass}>
          Réessayer le paiement
        </CSBalancePayButton>
      ) : (
        <Link href="/dashboard/mes-paiements" className={paymentActionClass}>
          Réessayer le paiement
        </Link>
      )}
    </PaymentResult>
  )
}
