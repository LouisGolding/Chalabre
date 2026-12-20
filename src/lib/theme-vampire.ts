// Theme temporaire "soiree vampire" (demande de Nicolas, 03/12/2026) :
// bascule UNIQUEMENT par date, sans action manuelle a la fin de la
// periode -- remplace les multiples hacks "/* TEMP ... */" qui vivaient
// jusqu'ici, en dur, dans globals.css, TopBanner.tsx, dashboard/page.tsx
// et auth/login/page.tsx (le theme y restait actif indefiniment tant que
// personne ne revenait les retirer a la main).
//
// Fenetre fixee a la demande explicite de Nicolas le 03/12/2026 ("Ok, tu
// peux appliquer ce theme en ligne des mtn" -> "des maintenant jusqu'au
// 15/01 inclus"), en remplacement d'une fenetre 31/12->15/01 decidee plus
// tot (voir claude/decisions-aurelie-produit.md). Bornes inclusives.
const THEME_VAMPIRE_START = '2026-12-03'
const THEME_VAMPIRE_END = '2027-01-15'

// Comparee sur la date du jour A PARIS (et non UTC, ni le fuseau du
// serveur/du navigateur) : Intl avec timeZone fait ce calcul correctement
// sans gerer soi-meme l'heure d'ete/hiver. Le format "en-CA" donne
// directement AAAA-MM-JJ, comparable lexicographiquement aux bornes
// ci-dessus.
export function isThemeVampireActif(now: Date = new Date()): boolean {
  const todayParis = now.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' })
  return todayParis >= THEME_VAMPIRE_START && todayParis <= THEME_VAMPIRE_END
}

// Message "nuit des immortels" (demande de Nicolas, 06/12/2026) : affiche
// aux personnes dont le sejour couvre le 31/12/2026 (reveillon) un rappel
// de tenue + d'apport (bouteille hard+soft, 30€ especes). Fait partie du
// theme vampire temporaire -- ne s'affiche que si isThemeVampireActif()
// est vrai en plus de cette condition de dates, jamais tout seul, pour
// qu'il disparaisse automatiquement avec le reste du theme le 16/01/2027.
// Bornes check_in/check_out toutes deux inclusives (meme convention que
// stayPhase/isThemeVampireActif : le jour d'arrivee et le jour de depart
// comptent comme presents).
const NUIT_DES_IMMORTELS_DATE = '2026-12-31'

function coversNuitDesImmortels(checkIn: string, checkOut: string): boolean {
  return checkIn <= NUIT_DES_IMMORTELS_DATE && checkOut >= NUIT_DES_IMMORTELS_DATE
}

// Sans séjour inscrit, la personne voit aussi l'annonce : elle peut encore venir.
export function annonceNuitDesImmortels(stays: { check_in: string; check_out: string }[], todayISO: string): boolean {
  if (!isThemeVampireActif() || todayISO > NUIT_DES_IMMORTELS_DATE) return false
  return stays.length === 0 || stays.some((s) => coversNuitDesImmortels(s.check_in, s.check_out))
}
