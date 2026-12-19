import { NextResponse } from 'next/server'
import { accountFor, stripeFor, transactionFeeLineItem } from '@/lib/stripe'
import { createClient } from '@/lib/supabase/server'
import { buildCsStatementDescriptorSuffix, firstNameOnly, csPeriodFromCheckOut } from '@/lib/utils'
import { findClosestNameMatch } from '@/lib/fuzzy-name'
import { otherNuclearFamilyMembers } from '@/lib/nuclear-family'

// Crée une session Stripe Checkout pour régler un paiement (contribution séjour ou
// cotisation mensuelle).
//
// ⚠️ SÉCURITÉ (corrigé le 19/09/2026) : le montant n'est JAMAIS pris du client.
// Avant, la route facturait le `amount` envoyé par le navigateur — n'importe
// qui pouvait payer 1 € une contribution de 100 €. Le montant, le propriétaire et le
// statut sont désormais relus en base à partir de l'id du paiement.
//
// Contribution séjour (`type: 'cs'`) : accepte désormais plusieurs `ids` à la
// fois (demandé par Aurélie le 22/09/2026) — un seul paiement Stripe pour
// régler d'un coup tout ce qu'une personne doit (pastille "Votre solde CS"
// ou "CS - <prénom>", voir ReserverSejour.tsx et src/lib/cs-balance.ts). Un
// `id` seul (ancien format, toujours utilisé par mes-paiements/page.tsx et
// le bouton "Payer" d'un séjour dans NextStayCard.tsx) reste accepté,
// équivalent à ids: [id].
//
// Une session Stripe n'encaisse que sur un seul compte (Lalande ou Canat,
// voir src/lib/stripe.ts) : si un solde CS mélange des séjours des deux
// côtés, on ne règle cette fois que ceux du côté du premier paiement
// demandé. Les autres restent dus et le solde affiché permet de les régler
// ensuite.
interface CsRowBooking {
  user_id: string
  guest_name: string | null
  check_out: string
  house_side: string | null
  // last_name ajoute le 27/10/2026 (voir isSelfTagged plus bas) -- pour
  // pouvoir reconstruire le nom complet du titulaire de CE sejour, pas
  // seulement son prenom.
  profiles:
    | { first_name: string; last_name: string; cs_payer_id: string | null }
    | { first_name: string; last_name: string; cs_payer_id: string | null }[]
    | null
}

type CsRow = {
  id: string
  amount: number
  status: string
  booking_id: string
  // Supabase renvoie un objet unique pour un embed many-to-one (chaque
  // cs_payment n'a qu'un seul booking) ; le tableau n'est là que par
  // prudence si jamais le client typé se comportait autrement.
  bookings: CsRowBooking | CsRowBooking[] | null
}

function asSingle<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

// Une erreur (clé Stripe invalide, compte non activé, paramètre refusé…)
// remonte au navigateur avec son vrai message : une 500 sans détail ne dit
// pas à la famille ce qui bloque.
export async function POST(request: Request) {
  try {
    return await handleCheckout(request)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[stripe/checkout] ${message}`)
    return NextResponse.json({ error: `Erreur serveur : ${message}` }, { status: 500 })
  }
}

async function handleCheckout(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const body = await request.json()
  const type = body.type
  const ids: string[] = Array.isArray(body.ids)
    ? body.ids.filter((v: unknown): v is string => typeof v === 'string' && v.length > 0)
    : typeof body.id === 'string' && body.id
      ? [body.id]
      : []

  if ((type !== 'cs' && type !== 'tm') || ids.length === 0) {
    return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 })
  }

  const { data: caller } = await supabase.from('profiles').select('role, first_name, last_name, nuclear_family').eq('id', user.id).single()
  const isAdmin = caller?.role === 'admin'
  const myFullName = caller ? `${caller.first_name} ${caller.last_name}` : null
  // Voir le commentaire détaillé sur le même correctif dans
  // src/lib/cs-balance.ts (27/10/2026, signalé par Nicolas : un
  // auto-étiquetage au prénom seul, ex. "Aurelie", ne correspondait
  // jamais à myFullName/registrantFullName -- prénom + nom complet).
  // Prénom seul ET prénom+nom proposés comme candidats ci-dessous, les
  // deux graphies réellement observées.
  const myNameCandidates = caller ? [caller.first_name, myFullName as string] : null

  const origin = request.headers.get('origin') ?? process.env.NEXT_PUBLIC_APP_URL

  // -------------------------------------------------------------
  // Cotisation mensuelle (tm) : inchangé, un seul paiement à la fois.
  // -------------------------------------------------------------
  if (type === 'tm') {
    const { data: payment } = await supabase
      .from('tm_payments')
      .select('amount, user_id, status, month, profiles(family_group)')
      .eq('id', ids[0])
      .single<{
        amount: number
        user_id: string
        status: string
        month: string | null
        profiles: { family_group: string } | { family_group: string }[] | null
      }>()

    if (!payment) {
      return NextResponse.json({ error: 'Paiement introuvable' }, { status: 404 })
    }
    if (payment.user_id !== user.id && !isAdmin) {
      return NextResponse.json({ error: 'Ce paiement ne vous appartient pas' }, { status: 403 })
    }
    if (payment.status === 'paid') {
      return NextResponse.json({ error: 'Ce paiement est déjà réglé' }, { status: 400 })
    }

    const amount = Number(payment.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Montant invalide' }, { status: 400 })
    }

    const label = `Cotisation mensuelle${payment.month ? ` (${payment.month})` : ''} — La Bâtisse`

    const account = accountFor(asSingle(payment.profiles)?.family_group)

    // Frais de transaction (1,5 %, voir transactionFeeLineItem dans
    // src/lib/stripe.ts) : ligne séparée, jamais mélangée au montant
    // officiel de la cotisation ci-dessus.
    const tmBaseAmountCents = Math.round(amount * 100)

    const session = await stripeFor(account).checkout.sessions.create({
      mode: 'payment',
      currency: 'eur',
      line_items: [
        {
          price_data: {
            currency: 'eur',
            product_data: { name: label, description: 'La Bâtisse — Chalabre' },
            unit_amount: tmBaseAmountCents,
          },
          quantity: 1,
        },
        transactionFeeLineItem(tmBaseAmountCents),
      ],
      metadata: { payment_type: type, payment_id: ids[0], user_id: payment.user_id },
      success_url: `${origin}/dashboard/paiement/succes?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/dashboard/paiement/annule`,
      customer_email: user.email,
      payment_intent_data: {
        metadata: { payment_type: type, payment_id: ids[0], user_id: payment.user_id },
      },
    })

    return NextResponse.json({ url: session.url })
  }

  // -------------------------------------------------------------
  // Contribution séjour (cs) : un ou plusieurs paiements, groupés en une seule
  // session Stripe si plusieurs séjours impayés d'une même personne sont
  // réglés d'un coup.
  // -------------------------------------------------------------
  const { data: rows } = await supabase
    .from('cs_payments')
    .select('id, amount, status, booking_id, bookings(user_id, guest_name, check_out, house_side, profiles(first_name, last_name, cs_payer_id))')
    .in('id', ids)

  const requested = (rows ?? []) as CsRow[]

  if (requested.length !== ids.length) {
    return NextResponse.json({ error: 'Paiement introuvable' }, { status: 404 })
  }
  if (requested.some((p) => p.status === 'paid')) {
    return NextResponse.json({ error: 'Un de ces paiements est déjà réglé' }, { status: 400 })
  }

  const accountOf = (p: CsRow) => accountFor(asSingle(p.bookings)?.house_side)
  const first = requested.find((p) => p.id === ids[0]) ?? requested[0]
  const account = accountOf(first)
  const payments = requested.filter((p) => accountOf(p) === account)
  const paidIds = payments.map((p) => p.id)

  // Autorisation : le compte qui a saisi le séjour (booking.user_id), la
  // personne elle-même quand le nom de l'accompagnant correspond à son
  // propre compte (tolérant aux accents/fautes de frappe depuis le
  // 07/10/2026 — findClosestNameMatch, même mécanisme que ensureGuestColor,
  // harmonisé avec computeCsBalance qui avait la même incohérence),
  // ou un admin — demandé par Aurélie le 22/09/2026 (ex. Emmanuelle règle
  // la contribution d'Oscar qu'elle a saisie, ou Oscar la règle lui-même).
  // Familles nucléaires (27/10/2026, demande d'Aurélie : "si un des deux
  // parents rentre le sejour de son enfant [...] l'un des deux parents
  // puisse payer") : un compte qui partage la même profiles.nuclear_family
  // que celui qui a saisi un séjour D'ACCOMPAGNANT (jamais pour le séjour
  // PROPRE de l'autre, voir isFamilyMember plus bas) peut aussi le régler
  // -- voir src/lib/nuclear-family.ts et le commentaire de computeCsBalance
  // dans src/lib/cs-balance.ts, même mécanisme.
  const familyMemberIds = new Set((await otherNuclearFamilyMembers(supabase, user.id, caller?.nuclear_family ?? null)).map((m) => m.id))

  // Paiement délégué (01/11/2026, cas Alexandre -> Guy, profiles.cs_payer_id) :
  // tous les comptes qui délèguent leur contribution séjour à un AUTRE compte,
  // pour pouvoir retrouver le bon ci-dessous, avec leur nom pour la
  // correspondance tolérante aux fautes de frappe.
  const { data: delegateProfiles } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, cs_payer_id')
    .not('cs_payer_id', 'is', null)
  const delegateProfilesList = (delegateProfiles ?? []).map((p) => ({
    candidates: [p.first_name, `${p.first_name} ${p.last_name}`],
    cs_payer_id: p.cs_payer_id as string,
  }))

  let resolvedFirstName: string | null = null
  for (const payment of payments) {
    const booking = asSingle(payment.bookings)
    if (!booking) {
      return NextResponse.json({ error: 'Séjour introuvable' }, { status: 404 })
    }
    const guestName = booking.guest_name?.trim()
    const isRegistrant = booking.user_id === user.id
    const isBeneficiary = !!guestName && !!myNameCandidates && findClosestNameMatch(guestName, myNameCandidates) !== -1
    // Un séjour dont le guest_name correspond en réalité au titulaire DE
    // CE séjour (son propre nom saisi par erreur comme accompagnant)
    // n'est pas un vrai accompagnant -- jamais partageable via la
    // famille nucléaire, même règle que src/lib/cs-balance.ts
    // (rectification du 27/10/2026, demande d'Aurélie).
    const registrantProfile = asSingle(booking.profiles)
    const registrantNameCandidates = registrantProfile
      ? [registrantProfile.first_name, `${registrantProfile.first_name} ${registrantProfile.last_name}`]
      : null
    const isSelfTagged =
      !!guestName && !!registrantNameCandidates && findClosestNameMatch(guestName, registrantNameCandidates) !== -1
    // Uniquement pour un vrai séjour d'accompagnant (guestName non vide,
    // et pas auto-étiqueté comme ci-dessus).
    const isFamilyMember = !!guestName && !isSelfTagged && familyMemberIds.has(booking.user_id)
    // Séjour PROPRE (sans accompagnant, ou auto-étiqueté) d'un autre
    // membre de la même famille nucléaire (ex. Aurélie) -- ouvert le
    // 03/11/2026, demande de Nicolas : "Option famille" (NextStayCard.tsx,
    // voir cs-balance.ts/CsFamilyOwnStay) doit pouvoir régler, depuis son
    // propre compte, la contribution séjour d'un parent qui a déjà
    // réservé sur LE SIEN -- revient volontairement sur la restriction
    // plus haute (qui ne partageait que les accompagnants) : seuls les
    // DEUX comptes d'une même famille nucléaire se débloquent l'un
    // l'autre ainsi, jamais un tiers.
    const isFamilyMemberOwnStay = (!guestName || isSelfTagged) && familyMemberIds.has(booking.user_id)
    // Paiement delegue (01/11/2026, cas unique Alexandre -> Guy, voir
    // profiles.cs_payer_id et NextStayCard.tsx/DelegatedStay).
    // Corrigé le 02/11/2026 (signalé par Nicolas : dans son cas concret,
    // le séjour d'Alexandre n'est PAS saisi par Alexandre lui-même --
    // c'est Nicolas qui l'a saisi, via "Ajouter un séjour", guest_name =
    // "Alexandre Lalande", exactement comme un accompagnant ordinaire).
    // L'ancienne version ne vérifiait que `registrantProfile.cs_payer_id`
    // -- le délégant QUI A SAISI son propre séjour sur son propre
    // compte -- donc ne reconnaissait jamais ce cas réel (le
    // `registrantProfile` est alors celui de Nicolas, pas d'Alexandre,
    // et Nicolas ne délègue rien). On cherche désormais le délégant par
    // son NOM (guestName quand présent, sinon le titulaire lui-même),
    // peu importe quel compte a saisi le séjour.
    const isDelegatedPayer = guestName
      ? delegateProfilesList.some((d) => d.cs_payer_id === user.id && findClosestNameMatch(guestName, d.candidates) !== -1)
      : registrantProfile?.cs_payer_id === user.id
    if (!isRegistrant && !isBeneficiary && !isFamilyMember && !isFamilyMemberOwnStay && !isDelegatedPayer && !isAdmin) {
      return NextResponse.json({ error: 'Ce paiement ne vous appartient pas' }, { status: 403 })
    }
    if (!resolvedFirstName) {
      resolvedFirstName = guestName
        ? firstNameOnly(guestName)
        : asSingle(booking.profiles)?.first_name ?? caller?.first_name ?? 'Famille'
    }
  }

  const totalAmount = payments.reduce((sum, p) => sum + Number(p.amount), 0)
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return NextResponse.json({ error: 'Montant invalide' }, { status: 400 })
  }

  const periods = payments.map((p) => csPeriodFromCheckOut(asSingle(p.bookings)!.check_out))
  const statementDescriptorSuffix = buildCsStatementDescriptorSuffix(resolvedFirstName ?? 'Famille', periods)

  const lineItems = payments.map((payment) => {
    const booking = asSingle(payment.bookings)!
    const period = csPeriodFromCheckOut(booking.check_out)
    const monthLabel = new Date(booking.check_out).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    return {
      price_data: {
        currency: 'eur',
        product_data: {
          name: `Contribution séjour — ${resolvedFirstName ?? 'Famille'} (séjour du ${new Date(booking.check_out).toLocaleDateString('fr-FR', { timeZone: 'UTC' })})`,
          description: `La Bâtisse — Chalabre (${monthLabel}, ${period.year}/${period.monthIndex + 1})`,
        },
        unit_amount: Math.round(Number(payment.amount) * 100),
      },
      quantity: 1,
    }
  })

  const primaryUserId = payments.find((p) => asSingle(p.bookings)!.user_id === user.id)
    ? user.id
    : asSingle(payments[0].bookings)!.user_id

  // Frais de transaction (1,5 %, voir transactionFeeLineItem dans
  // src/lib/stripe.ts) : une seule ligne séparée pour tout le groupe,
  // basée sur la somme exacte des lignes de contribution séjour ci-dessus
  // (jamais sur un arrondi recalculé depuis totalAmount) -- les
  // montants officiels de cs_payments.amount restent inchangés, en base
  // comme à l'écran.
  const csBaseAmountCents = lineItems.reduce((sum, li) => sum + li.price_data.unit_amount, 0)

  const session = await stripeFor(account).checkout.sessions.create({
    mode: 'payment',
    currency: 'eur',
    line_items: [...lineItems, transactionFeeLineItem(csBaseAmountCents)],
    metadata: {
      payment_type: 'cs',
      payment_id: paidIds[0],
      payment_ids: JSON.stringify(paidIds),
      user_id: primaryUserId,
    },
    success_url: `${origin}/dashboard/paiement/succes?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/dashboard/paiement/annule?cs=${paidIds.join(',')}`,
    customer_email: user.email,
    payment_intent_data: {
      statement_descriptor_suffix: statementDescriptorSuffix,
      metadata: {
        payment_type: 'cs',
        payment_id: paidIds[0],
        payment_ids: JSON.stringify(paidIds),
        user_id: primaryUserId,
      },
    },
  })

  return NextResponse.json({ url: session.url })
}
