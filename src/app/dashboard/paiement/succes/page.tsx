import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PaymentResult, paymentActionClass } from '@/components/payment/PaymentResult'
import { isCheckoutPaid } from '@/lib/stripe'

export default async function PaiementSuccesPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams
  if (!session_id) redirect('/dashboard/mes-paiements')

  const paid = await isCheckoutPaid(session_id)

  return (
    <PaymentResult
      ok={paid}
      title={paid ? 'Paiement confirmé' : 'Le paiement n’est pas confirmé'}
      text={
        paid
          ? 'Votre paiement a bien été reçu.'
          : 'Nous n’avons pas reçu la confirmation de votre paiement. Vérifiez « Mes paiements » avant de réessayer.'
      }
    >
      <Link href="/dashboard/mes-paiements" className={paymentActionClass}>
        Voir mes paiements
      </Link>
    </PaymentResult>
  )
}
