import { differenceInYears, parseISO } from 'date-fns'
import { parseFrenchDate } from '@/lib/utils'

// En dessous, c'est presque toujours la date du jour ou l'année en cours
// saisie par erreur : les jeunes enfants n'ont pas de compte à eux, un parent
// ajoute leurs séjours.
const MIN_ACCOUNT_AGE = 10

export type OwnBirthDate = { iso: string; age: number } | { error: string }

export function parseOwnBirthDate(input: string): OwnBirthDate {
  const year = Number(input.slice(6))
  const iso = parseFrenchDate(input)
  const age = iso ? differenceInYears(new Date(), parseISO(iso)) : null
  if (year >= new Date().getFullYear() || (age !== null && age < MIN_ACCOUNT_AGE)) {
    return { error: `Vérifiez l’année : ${year} n’est pas une année de naissance possible. Indiquez le jour où vous êtes né(e), pas la date d’aujourd’hui.` }
  }
  if (!iso || age === null) {
    return { error: 'Date de naissance invalide. Format attendu : JJ/MM/AAAA, par exemple 14/07/1985.' }
  }
  return { iso, age }
}
