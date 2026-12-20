import { cache } from 'react'
import { failureReasonLabel } from '@/lib/failure-reason'
import type { createClient } from '@/lib/supabase/server'

// "overdue" n'est posé que par le webhook Stripe, sur un paiement refusé.
export const getFailedPayments = cache(async (supabase: Awaited<ReturnType<typeof createClient>>, userId: string) => {
  const [cs, tm] = await Promise.all([
    supabase.from('cs_payments').select('id, amount, failure_reason').eq('user_id', userId).eq('status', 'overdue'),
    supabase.from('tm_payments').select('amount, failure_reason').eq('user_id', userId).eq('status', 'overdue'),
  ])
  const error = cs.error ?? tm.error
  if (error) console.error(`[failed-payments] ${error.message}`)

  const csIds = (cs.data ?? []).map((p) => p.id as string)
  // Un clic ne règle que les contributions séjour : ne pas annoncer les deux
  // montants ensemble.
  const refused = csIds.length > 0 ? cs.data : tm.data
  return {
    csIds,
    amount: (refused ?? []).reduce((sum, p) => sum + Number(p.amount), 0),
    reason: failureReasonLabel(refused?.[0]?.failure_reason),
  }
})
