import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Style commun a toutes les pastilles de selection "texte simple" du site
// (categorie/urgence/periode/tri dans Entretien, age/cote de la maison
// dans le widget "Prochain sejour") : repris a l'identique du selecteur
// de vue du Planning ("Semaine / Quinzaine / Mois / Annee", voir
// PlanningView.tsx) a la demande de Nicolas le 04/10/2026 ("exactement
// comme ... meme typo, meme espacement, majuscules, dimension, [l'etat]
// selectionne ou non"). Pas d'encadre/fond, juste un texte en gras plein
// si selectionne, gris clair sinon.
export function viewTogglePillClass(selected: boolean): string {
  return cn(
    'text-xs uppercase tracking-[0.08em] transition-colors hover:text-foreground md:text-sm',
    selected ? 'font-semibold text-foreground' : 'font-normal text-foreground/60'
  )
}

// Style commun a toutes les pastilles D'ACTION du site (un bouton qui
// declenche une action -- pas un selecteur d'etat, voir
// viewTogglePillClass ci-dessus pour ceux-la). Harmonisation demandee par
// Nicolas le 04/10/2026 sur 6 pastilles reparties dans 3 onglets :
// "+ Ajouter" (Entretien, TasksBoard.tsx), "+ Ajouter des photos" et
// "Publier" (Realisations, RealisationsBoard.tsx), "Supprimer ce sejour"
// et "Modifier"/"Valider" (Planning, NextStayCard.tsx). Spec exacte :
// "petit encadre rectangulaire sans arrondi de la meme couleur que la
// typo. En majuscules 14px, espacement 0,08, gras 600. Meme couleur que
// les titres des widgets [...]. Lorsqu'on les survole a la souris, le
// fond change et devient la couleur de fond de l'onglet 'beige canson'"
// -- le survol reutilise donc directement la texture `pill-canson-hover`
// deja construite pour les pastilles du widget "Prochain sejour" (voir
// globals.css). A appliquer sur un <button> natif (pas le composant
// <Button>, dont le rounded-lg/bg-primary par defaut entrerait en
// conflit avec cette spec).
// Ajustement du 05/10/2026 (demande par Nicolas) : taille de police
// ramenee de 14px a 10px (text-[10px]), graisse de 600 a 500
// (font-medium), padding vertical de 6px a 2px (py-0.5) -- la largeur
// des encadres reste auto (w-fit).
export const actionPillClass =
  'pill-canson-hover inline-flex w-fit items-center justify-center gap-1.5 whitespace-nowrap rounded-none border border-foreground px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-foreground transition-colors disabled:pointer-events-none disabled:opacity-50'

// Action principale d'un écran (réserver, payer, réessayer) : partout le même
// bouton plein, clair sur la photo et les bannières foncées.
export function primaryButtonClass(onDark = false) {
  return cn(
    'inline-flex min-h-10 w-fit items-center justify-center whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-80 disabled:pointer-events-none disabled:opacity-50',
    onDark ? 'bg-background text-foreground' : 'bg-foreground text-background'
  )
}

export function formatEuros(amount: number): string {
  return `${Number.isInteger(amount) ? amount : amount.toFixed(2).replace('.', ',')}\u00a0€`
}

// Season logic: Summer = April 1 - October 30, Winter = October 31 - March 31
export function getSeason(dateISO: string): 'summer' | 'winter' {
  const monthDay = dateISO.slice(5, 10)
  return monthDay >= '04-01' && monthDay <= '10-30' ? 'summer' : 'winter'
}

// CS rate calculation
export function calculateCSRate(dateISO: string, age: number, withParents: boolean): number {
  const season = getSeason(dateISO)

  if (season === 'summer') {
    if (age >= 16) return 10
    if (age < 16 && withParents) return 5
    return 10 // under 16 without parents
  } else {
    if (age >= 16) return 15
    if (age < 16 && withParents) return 10
    return 15 // under 16 without parents
  }
}

const DAY_MS = 86_400_000
const MAX_STAY_NIGHTS = 366

// Attribut `max` des champs date : sans lui, Chrome accepte une année à 6 chiffres.
export const MAX_DATE_INPUT = '2099-12-31'

// Nombre de nuits entre deux dates ISO, 0 si le séjour est invalide ou
// dépasse un an. Une année en cours de frappe passe par 0002, 0020... : sans
// ce plafond, le calcul nuit par nuit bloquait la page plusieurs secondes.
export function stayNights(checkIn: string, checkOut: string): number {
  const nights = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / DAY_MS)
  return nights > 0 && nights <= MAX_STAY_NIGHTS ? nights : 0
}

// Calcul en UTC : en heure locale, un séjour à cheval sur le passage à
// l'heure d'été comptait une nuit de trop.
export function calculateTotalCS(
  checkIn: string,
  checkOut: string,
  age: number,
  withParents: boolean
): number {
  const start = Date.parse(checkIn)
  const nights = stayNights(checkIn, checkOut)
  let total = 0
  for (let night = 0; night < nights; night++) {
    const nightISO = new Date(start + night * DAY_MS).toISOString().slice(0, 10)
    total += calculateCSRate(nightISO, age, withParents)
  }
  return total
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount)
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat('fr-FR').format(new Date(date))
}

// Date de naissance saisie en texte libre "JJ/MM/AAAA" plutôt que via un
// calendrier -- demandé par Aurélie le 27/10/2026 ("ne fait pas de
// proposition par calendrier, suggère juste un format JJ/MM/AAAA, et
// laisse les gens taper leur date"). Utilisé par le formulaire
// d'inscription et celui de complétion de profil.
//
// Convertit "JJ/MM/AAAA" en ISO ("AAAA-MM-JJ"), ou renvoie null si le
// texte ne correspond pas à une date réellement valide (plausibilité :
// pas dans le futur, pas avant 1900) -- y compris une date qui "déborde"
// sur le mois suivant (ex. 31/02) silencieusement acceptée par le
// constructeur Date natif.
export function parseFrenchDate(input: string): string | null {
  const match = input.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  if (year < 1900 || date > new Date()) return null
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
}

/** Inverse de parseFrenchDate : ISO ("AAAA-MM-JJ") -> "JJ/MM/AAAA", pour
 * pré-remplir le champ texte à partir d'une date déjà connue (profil en
 * cours de complétion). Chaîne vide si la valeur n'est pas de la forme
 * attendue (ex. UNKNOWN_DATE_OF_BIRTH). */
export function formatFrenchDateInput(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return ''
  return `${match[3]}/${match[2]}/${match[1]}`
}

/** Formate la saisie EN COURS du champ "date de naissance" (JJ/MM/AAAA)
 * en insérant automatiquement les "/" après le jour et après le mois --
 * demandé par Aurélie le 28/10/2026 ("on tape 29, le '/' se met, puis
 * 04, le '/' se met, puis 1945"). `previousValue` est la valeur affichée
 * juste avant cette frappe : nécessaire pour qu'un Retour arrière juste
 * après un "/" auto-inséré supprime aussi le chiffre qui le précède --
 * sinon le "/" semblerait se réinsérer tout seul puisqu'il est recalculé
 * à partir des mêmes chiffres restants. */
export function formatDateInputValue(raw: string, previousValue: string): string {
  let digits = raw.replace(/\D/g, '')
  if (raw.length < previousValue.length && previousValue.endsWith('/') && raw === previousValue.slice(0, -1)) {
    digits = digits.slice(0, -1)
  }
  digits = digits.slice(0, 8)
  let out = digits.slice(0, 2)
  if (digits.length >= 2) out += '/'
  out += digits.slice(2, 4)
  if (digits.length >= 4) out += '/'
  out += digits.slice(4, 8)
  return out
}

// Casse normalisée pour l'affichage d'un prénom/nom (une majuscule au
// début, le reste en minuscule), quelle que soit la casse telle que
// saisie en base -- demandé par Aurélie le 26/10/2026 ("Eva" s'affichait
// "eVA" sur le planning, un champ de saisie libre comme guest_name
// pouvant contenir n'importe quelle casse). Respecte les mots composés
// (espace, apostrophe, trait d'union), ex. "jean-pierre" → "Jean-Pierre".
export function properCase(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('fr-FR')
    .replace(/(^|[\s'-])(\p{L})/gu, (_match, sep: string, letter: string) => sep + letter.toLocaleUpperCase('fr-FR'))
}

// Certains champs de saisie (ex. "Nom Prénom" d'un accompagnant, voir
// StayEntry dans NextStayCard.tsx) peuvent contenir un nom de famille,
// mais celui-ci ne doit jamais s'afficher ailleurs sur le site (planning,
// pastilles de solde CS...) — seul le prénom, comme pour les titulaires de
// compte (profile.first_name). On ne garde donc que le premier mot saisi,
// toujours affiché en casse normalisée (voir properCase ci-dessus).
export function firstNameOnly(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? fullName
  return properCase(first)
}

// Nom à afficher pour un séjour/paiement : celui de l'occupant réel
// (guest_name, ex. "Eva", "Otto") plutôt que celui du compte qui a fait la
// saisie pour lui (ex. jamais "Guillaume" pour le séjour d'Eva, ni
// "Nicolas Lalande" pour celui d'Otto) -- demandé par Aurélie le
// 26/10/2026. Un accompagnant sans compte propre n'a pas de nom de
// famille enregistré : on reprend par hypothèse celui du titulaire qui a
// saisi le séjour (même famille), ex. "Otto Lalande".
export function occupantDisplayName(
  guestName: string | null | undefined,
  owner: { first_name: string; last_name: string } | null | undefined
): string {
  if (guestName?.trim()) return `${firstNameOnly(guestName)} ${owner ? properCase(owner.last_name) : ''}`.trim()
  if (!owner) return '—'
  return `${properCase(owner.first_name)} ${properCase(owner.last_name)}`
}

// Phase d'un séjour par rapport à aujourd'hui (demandé par Nicolas le
// 23/09/2026, pour le titre évolutif des bannières "Votre séjour" /
// "Ajouter un séjour" du Planning) : 'upcoming' tant qu'il n'a pas
// commencé, 'ongoing' entre le jour d'arrivée (inclus) et le jour de
// départ (exclu — le départ a lieu ce jour-là, le séjour n'est plus "en
// cours" ce jour), 'past' sinon. Comparaison en chaînes ISO (YYYY-MM-DD),
// pas d'objets Date : évite tout souci de fuseau horaire, une comparaison
// lexicographique suffit pour des dates au même format.
export type StayPhase = 'upcoming' | 'ongoing' | 'past'

export function stayPhase(checkIn: string, checkOut: string, today: Date = new Date()): StayPhase {
  const todayISO = today.toISOString().slice(0, 10)
  if (todayISO < checkIn) return 'upcoming'
  if (todayISO < checkOut) return 'ongoing'
  return 'past'
}

// Comparaison de noms insensible à la casse et aux espaces superflus —
// même convention que guest_people (voir migration_guest_people.sql) et
// ensureGuestColor dans /api/bookings/quick : Nicolas a confirmé qu'une
// correspondance exacte du nom complet suffit, le nom et prénom complets
// étant toujours saisis (pas de risque réel d'homonymie). Réutilisée ici
// pour relier le solde CS d'un accompagnant (guest_name en texte libre) à
// son propre compte quand il en a un — demandé par Aurélie le 22/09/2026
// (voir src/lib/cs-balance.ts).
export function normalizeName(name: string): string {
  return name.trim().toLowerCase()
}

// Mois sur 3 lettres, toujours dans cet ordre — demandé par Aurélie le
// 22/09/2026 pour le libellé bancaire des paiements de contribution séjour
// (voir buildCsStatementDescriptorSuffix ci-dessous).
export const MONTHS_3 = [
  'JAN', 'FEV', 'MAR', 'AVR', 'MAI', 'JUN',
  'JUL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC',
] as const

export interface CsPeriod {
  year: number
  monthIndex: number // 0-11
}

// Période (année/mois) d'un séjour pour le libellé de paiement de sa contribution
// séjour — on prend le DERNIER jour du séjour (check_out), demandé par
// Aurélie le 22/09/2026 : "CS_PRENOM_ANNEE/MOIS DU DERNIER JOUR DU
// SEJOUR".
export function csPeriodFromCheckOut(checkOutISO: string): CsPeriod {
  const d = new Date(checkOutISO)
  return { year: d.getUTCFullYear(), monthIndex: d.getUTCMonth() }
}

// Fin du libellé bancaire d'un règlement de contribution séjour : le prénom et
// le mois du dernier jour de chaque séjour, ex. LEA JUN26 (demande
// d'Aurélie : le libellé affiche le mois du séjour).
//
// Pour un paiement par carte, Stripe refuse un libellé complet : il accepte
// seulement un suffixe, affiché après le libellé abrégé du compte
// (ex. "LABATISSE* OSCAR JUN26"), et les banques coupent le tout à 22
// caractères. Le libellé abrégé fait au plus 10 caractères, plus "* " :
// il reste donc 10 caractères pour le suffixe. Au-delà, on raccourcit
// d'abord le prénom (jusqu'à 3 lettres), puis on retire les séjours les plus
// anciens : un paiement groupé n'affiche donc que le mois le plus récent.
// Le détail de chaque séjour reste sur le reçu Stripe (lignes du paiement). Seules les lettres non accentuées sont gardées dans le prénom
// (Stripe interdit < > \ ' " *).
const TS_DESCRIPTOR_SUFFIX_MAX = 10

export function buildCsStatementDescriptorSuffix(firstName: string, periods: CsPeriod[]): string {
  const uniqueSorted = Array.from(
    new Map(periods.map((p) => [`${p.year}-${p.monthIndex}`, p])).values()
  ).sort((a, b) => a.year - b.year || a.monthIndex - b.monthIndex)

  let segments = uniqueSorted.map((p) => `${MONTHS_3[p.monthIndex]}${String(p.year).slice(-2)}`)

  let name = firstName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // retire les accents (é -> e, etc.)
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
  if (!name) name = 'X'

  const build = () => `${name} ${segments.join('+')}`
  let result = build()

  while (result.length > TS_DESCRIPTOR_SUFFIX_MAX && name.length > 3) {
    name = name.slice(0, -1)
    result = build()
  }
  while (result.length > TS_DESCRIPTOR_SUFFIX_MAX && segments.length > 1) {
    segments = segments.slice(1) // retire le séjour le plus ancien en premier
    result = build()
  }

  return result
}
