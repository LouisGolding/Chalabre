// `failure_reason` contient le code et le message anglais de Stripe ; les
// anciennes lignes n'ont que le message.
const REASONS: [RegExp, string][] = [
  [/insufficient[_ ]funds/i, 'Fonds insuffisants sur la carte'],
  [/authentication/i, 'Validation bancaire (3D Secure) non effectuée ou refusée'],
  [/expired/i, 'Carte expirée'],
  [/incorrect_cvc|invalid_cvc|security code/i, 'Code de sécurité de la carte incorrect'],
  [/incorrect_number|invalid_number|card number/i, 'Numéro de carte incorrect'],
  [/limit_exceeded|exceed/i, 'Plafond de la carte dépassé'],
  [/declined|do_not_honor/i, 'Carte refusée par la banque'],
]

export function failureReasonLabel(raw: string | null | undefined): string {
  return REASONS.find(([pattern]) => pattern.test(raw ?? ''))?.[1] ?? 'Paiement refusé, raison non précisée'
}
