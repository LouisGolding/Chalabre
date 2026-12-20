import { CSBalancePayButton } from '@/components/payment/CSBalancePayButton'
import { formatEuros, primaryButtonClass } from '@/lib/utils'

// Rien à régler : rien à afficher.
export function PayDue({
  amount,
  ids,
  onDark,
  label = 'Payer',
}: {
  amount: number
  ids: string[]
  onDark: boolean
  label?: string
}) {
  if (amount <= 0 || ids.length === 0) return null
  return (
    <CSBalancePayButton ids={ids} className={primaryButtonClass(onDark)}>
      {label} {formatEuros(amount)}
    </CSBalancePayButton>
  )
}
