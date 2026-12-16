'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { shouldUseWhiteText } from '@/lib/colors'
import type { UserRole } from '@/types'

interface Tile {
  href: string
  label: string
  // Comptes "invité" : toute la 2e ligne de la grille (voir plus bas),
  // donc Réalisations, Entretien et Budget depuis le 29/09/2026 (Entretien
  // s'y est ajouté à cette date, auparavant visible pour tous — demandé
  // par Nicolas). Documents n'a pas de tuile pour l'instant : Nicolas
  // réfléchit encore à où le faire apparaître (27/09/2026).
  hiddenForFriend?: boolean
  // Réservée aux comptes admin : masquée aussi pour les comptes
  // "family", pas seulement "friend" -- la page elle-même redirige tout
  // compte non-admin. A servi pour Budget du 16/10/2026 au 17/10/2026
  // (onglet alors admin uniquement) ; depuis le 17/10/2026 Budget est
  // ouvert aux comptes "family" (seul le widget "Déposer le relevé
  // bancaire" y reste réservé aux admins, voir BudgetBoard.tsx) et ne
  // porte donc plus ce flag -- conservé pour un futur onglet qui en
  // aurait besoin.
  adminOnly?: boolean
}

// Grille de navigation de la page d'accueil — refonte du 27/09/2026
// demandée par Nicolas, sur le modèle du visuel qu'il a fourni : 6
// tuiles, 3 colonnes x 2 lignes, qui remplacent les onglets qui étaient
// avant dans le bandeau du haut (TopBanner, désormais réduit au seul
// dessin de la bâtisse). "Entretien" est un renommage de l'ancien onglet
// "Tâches" (même route /dashboard/taches), pas un nouvel onglet.
// Ordre demandé par Nicolas le 29/09/2026 (2 lignes de 3) :
// ligne 1 - Planning / Guide de la maison / Contacts
// ligne 2 - Réalisations / Entretien / Budget
// Toute la 2e ligne est masquée pour les comptes "invité" (hiddenForFriend
// sur ses 3 tuiles) : Entretien rejoint donc Réalisations et Budget dans
// ce qu'un invité ne voit plus du tout, plutôt que de rester affiché seul
// sur une 2e ligne vide.
const TILES: Tile[] = [
  { href: '/dashboard/planning', label: 'Planning' },
  { href: '/dashboard/guide', label: 'Guide de la maison' },
  { href: '/dashboard/contacts', label: 'Contacts' },
  { href: '/dashboard/realisations', label: 'Réalisations', hiddenForFriend: true },
  { href: '/dashboard/taches', label: 'Entretien', hiddenForFriend: true },
  { href: '/dashboard/budget', label: 'Budget', hiddenForFriend: true },
]

// Épinglée en BAS de l'écran (demandé par Nicolas le 27/09/2026 : "place
// le bandeau ... en bas de l'ecran"), au-dessus de BottomNav (le bandeau
// "Membres / Suivi paiements / Se déconnecter", toujours affiché lui
// aussi en position fixe). Position par rapport à BottomNav, essayée
// dans cet ordre le 27/09/2026 : d'abord un vrai espace supplémentaire
// (bottom-24/28, 2x la hauteur de BottomNav) ; puis, visuel annoté à
// l'appui (ligne verte), un accolement complet à BottomNav (bottom-12/
// 14, sa hauteur exacte, donc zéro espace entre les deux conteneurs) ;
// puis, toujours le même jour, Nicolas a trouvé l'espace jusqu'au texte
// "Se déconnecter" encore trop grand (le texte est centré dans
// BottomNav, donc en retrait de son propre bord haut) et a demandé de le
// réduire — d'où bottom-7/md:bottom-9 actuel, qui rapproche la grille de
// BottomNav sans chevaucher son texte. Si Nicolas veut resserrer
// davantage, continuer dans cette direction (diminuer encore
// bottom-7/9), en pensant à ajuster en miroir le padding-bottom du
// contenu de dashboard/page.tsx (pb-[250px]/md:pb-[302px] — voir sa
// propre note de calcul). Fond transparent :
// la photo de la page d'accueil (voir
// dashboard/page.tsx) couvre désormais toute la page et se voit donc
// déjà à travers les espaces entre les tuiles, comme sur le visuel de
// Nicolas — TileNav a eu son propre fond photo un temps
// (public/images/tuiles-bg.jpg) le 27/09/2026, remplacé le même jour par
// cette photo plein écran unique. Seules les tuiles elles-mêmes gardent
// un fond plein (bg-card). Pour l'instant affichée uniquement sur la
// page d'accueil (dashboard/page.tsx) ; Nicolas veut aussi ce bandeau
// sur tous les autres onglets mais réfléchit encore à une version
// réduite et à sa cohabitation avec BottomNav — à étendre une fois ce
// point tranché.
// Pastille de nouveaute sur les tuiles Entretien/Réalisations (design
// retenu du 03/11/2026, Artifact "notif-nouveaute-mockup", valide par
// Nicolas : "le chiffre aligné de la proposition B, coloré selon le
// profil de la personne") -- voir src/app/api/notifications/badges/route.ts
// et supabase/migration_item_seen.sql.
type TileBadge = { count: number; color: string } | null

// Clé localStorage mémorisant que la croix occitane a déjà tourné une
// fois pour cet utilisateur (16/12/2026, demande d'Aurélie : "une seule
// fois, jamais revue") -- voir isPeeking plus bas. Suit le même motif
// (lecture/écriture encadrées d'un try/catch, silencieux en navigation
// privée) que les clés localStorage de ContactsBoard.tsx.
const CROIX_SEEN_STORAGE_KEY = 'tilenav-croix-occitane-vue'

export function TileNav({ role }: { role: UserRole }) {
  const pathname = usePathname()
  // Comptes "friend" n'ont jamais ces deux tuiles (hiddenForFriend) --
  // pas la peine d'interroger l'API pour elles.
  const skipBadges = role === 'friend'
  const [badges, setBadges] = useState<{ taches: TileBadge; realisations: TileBadge }>({
    taches: null,
    realisations: null,
  })
  // Refait a chaque changement d'onglet (pas seulement au montage) :
  // ouvrir Entretien ou Réalisations marque ses elements "vus" cote
  // serveur (voir TasksBoard.tsx / RealisationsBoard.tsx) -- revenir
  // ensuite sur un autre onglet doit refleter immediatement la pastille
  // mise a jour, sans attendre un rechargement complet de la page
  // (TileNav vit dans le layout partage, jamais remonte entre deux
  // onglets du tableau de bord).
  useEffect(() => {
    if (skipBadges) return
    let cancelled = false
    fetch('/api/notifications/badges')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setBadges({ taches: data.taches ?? null, realisations: data.realisations ?? null })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [pathname, skipBadges])
  // Comme TopBanner : seule l'accueil a une photo plein écran en fond
  // (voir dashboard/page.tsx) — les espaces entre les tuiles y restent
  // transparents pour laisser voir la photo, comme prévu à l'origine.
  const hasPhotoBackground = pathname === '/dashboard'
  const isFriend = role === 'friend'
  const isAdmin = role === 'admin'
  const tiles = TILES.filter((tile) => (!isFriend || !tile.hiddenForFriend) && (!tile.adminOnly || isAdmin))

  // Repliée par défaut partout, y compris l'accueil depuis le 16/12/2026
  // (demande d'Aurélie, voir plus bas) -- avant cette date, l'accueil
  // seul démarrait dépliée (hasPhotoBackground) pour se refermer
  // automatiquement juste après (ancien HOME_PEEK_DELAY_MS, retiré). Le
  // signal "il y a quelque chose ici" est désormais porté par isPeeking
  // plus bas (la croix tourne) plutôt que par la grille elle-même.
  const [isOpen, setIsOpen] = useState(false)
  // Repliée par défaut à CHAQUE arrivée sur un onglet, pas seulement au tout
  // premier chargement (demandé par Nicolas le 02/10/2026) : TileNav vit
  // dans le layout partagé du tableau de bord (dashboard/layout.tsx) et
  // n'est donc jamais remontée par une navigation interne (Planning -> Guide
  // de la maison, etc.) -- useState(false) seul ne referme la grille qu'au
  // tout premier rendu ; sans ceci, une grille laissée ouverte sur un onglet
  // restait ouverte en changeant d'onglet. Ajustement de state pendant le
  // rendu (motif recommandé par React pour réagir à un changement de prop/
  // route, voir "Adjusting state when a prop changes") plutôt qu'un
  // useEffect, pour rester conforme à la règle eslint
  // react-hooks/set-state-in-effect du projet.
  const [lastPathname, setLastPathname] = useState(pathname)

  // "Il y a quelque chose ici" avant le tout premier clic sur la croix
  // occitane (16/12/2026, demande d'Aurélie : "plutôt que de la voir se
  // refermer quand on arrive sur la page, elle sera par défaut déjà
  // fermée, en revanche, la petite roue croix occitane tournera, jusqu'à
  // ce que l'utilisateur clique une première fois dessus") -- remplace
  // l'ancienne ouverture "démonstrative" de la grille suivie d'une
  // fermeture automatique (HOME_PEEK_DELAY_MS, retiré).
  const [isPeeking, setIsPeeking] = useState(false)

  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    setIsOpen(false)
    // Par défaut à chaque arrivée sur un onglet : pas de spin tant que
    // l'effet suivant n'a pas eu l'occasion de lire le localStorage (ni
    // de spin du tout sur les pages autres que l'accueil). Ajusté ici,
    // en même temps que isOpen ci-dessus et pour la même raison (règle
    // eslint react-hooks/set-state-in-effect du projet).
    setIsPeeking(false)
  }

  // Dès l'arrivée sur l'accueil (montage ou changement de pathname),
  // relance le signal si la croix n'a encore jamais été vue -- mémorisé
  // durablement dans le navigateur (localStorage, CROIX_SEEN_STORAGE_KEY
  // ci-dessus), et non simplement en mémoire le temps de la session :
  // réponse explicite d'Aurélie, "une seule fois, jamais revue", même
  // après rechargement ou nouvelle visite. Ne couvre qu'un seul sens
  // (false -> true) : repasser à false (en quittant l'accueil, ou une
  // fois vue) est déjà fait ci-dessus pendant le rendu, jamais ici --
  // un effet qui n'appelle setState que dans une branche conditionnelle
  // (jamais dans tous les cas) reste conforme à la règle eslint
  // react-hooks/set-state-in-effect du projet (même motif que la lecture
  // du localStorage dans ContactsBoard.tsx). Couvre aussi bien une
  // navigation interne qu'un retour sur l'onglet navigateur sans
  // navigation (plus besoin d'un listener focus/visibilitychange dédié :
  // contrairement à l'ancienne grille, la croix ne s'arrête plus toute
  // seule après un délai, donc rien à relancer).
  useEffect(() => {
    if (!hasPhotoBackground) return
    // setState différé (même motif que les deux anciens useEffect de ce
    // fichier, qui passaient par setTimeout) : un appel synchrone à
    // setIsPeeking ici, en plein corps de l'effet, déclenche la règle
    // eslint react-hooks/set-state-in-effect du projet (setState doit
    // être appelé depuis un callback, pas directement dans l'effet).
    // Délai de 0ms : aucune temporisation voulue, seulement différer
    // l'appel au tick suivant.
    const id = setTimeout(() => {
      try {
        if (localStorage.getItem(CROIX_SEEN_STORAGE_KEY) !== '1') {
          setIsPeeking(true)
        }
      } catch {
        // Navigation privée / stockage bloqué : pas de signal, tant pis
        // -- juste un confort visuel, pas une donnée critique.
      }
    }, 0)
    return () => clearTimeout(id)
  }, [pathname, hasPhotoBackground])
  // Poignée affichée sur toutes les pages, accueil compris depuis le
  // 23/10/2026 (showToggle valait auparavant !hasPhotoBackground, donc
  // false sur l'accueil -- plus de différence de système entre les
  // pages, seul l'état replié/déplié par défaut change).
  const showToggle = true
  const isExpanded = showToggle ? isOpen : true
  // Halo flou derrière la croix : visible seulement quand quelque chose
  // de "chargé" passe dessous (texte/caractères de la page, ou la photo
  // de l'accueil), pas sur le fond beige canson uni (demande d'Aurélie du
  // 23/10/2026, après la mise en place du halo). Sur l'accueil
  // (hasPhotoBackground), la photo est toujours derrière, repliée ou
  // dépliée -- halo toujours visible. Sur les autres pages : repliée
  // (!isExpanded), le fond papier fixe de cette grille est encore à
  // opacity-0 (voir plus bas) donc le contenu de la page défile
  // potentiellement dessous -- halo visible ; dépliée (isExpanded), ce
  // même fond papier recouvre tout en beige uni -- halo masqué.
  const showHalo = hasPhotoBackground || !isExpanded

  return (
    <div
      className={cn(
        // z-50 (23/10/2026, demande d'Aurélie : "veille a ce que la croix
        // occitane soit au dessus du bandeau du bas, et pas masqué par ce
        // dernier") -- pour les comptes admin, qui gardent BottomNav
        // (z-40, voir BottomNav.tsx) en plus de cette grille, la poignée
        // repliée (bottom-6/md:bottom-7, 24px/28px) tombe dans la hauteur
        // même de BottomNav (h-12/h-14, 48px/56px) : avec un z-index plus
        // bas (z-30 auparavant) que le fond opaque de BottomNav sur les
        // pages sans photo, la croix se retrouvait peinte EN DESSOUS, donc
        // invisible. z-50 (> 40) place cette grille, poignée comprise,
        // toujours au-dessus de BottomNav, pour tous les rôles.
        'fixed inset-x-0 z-50 transition-[bottom] duration-[1500ms] ease-in-out',
        // Position verticale simplifiée le 25/10/2026 (demande d'Aurélie :
        // "sur les comptes admin, je veux que la grille des onglets soit
        // collée au bandeau du bas [...] pour les autres comptes, famille
        // et invités, la grille des onglets doit etre collée en bas"),
        // maquette validée avant implémentation -- remplace tous les
        // réglages d'écart précédents (bottom-6/7/9, puis les valeurs
        // admin-only en pixels). Plus de distinction repliée/dépliée :
        // "collée" s'applique aux deux. Comptes admin : bottom-12/
        // md:bottom-14, la hauteur exacte de BottomNav (h-12/h-14, voir
        // BottomNav.tsx) -- le bord bas de cette grille touche donc
        // directement le bord haut de BottomNav, sans écart. Comptes
        // famille/invités (sans BottomNav, voir le rendu de TileNav lui-
        // même) : bottom-0, collée directement au bas de l'écran.
        isAdmin ? 'bottom-12 md:bottom-14' : 'bottom-0'
      )}
    >
      {/* Fond fixe derrière la grille (uniquement quand elle est
          déployée), demandé par Nicolas le 28/09/2026 : sur les onglets
          au fond texturé (tous sauf l'accueil), le texte de la page
          défilait alors qu'il se voyait dans les espaces entre les
          tuiles (nav sans fond propre, seules les tuiles sont opaques en
          bg-card) — désormais un fond fixe (même texture papier que le
          reste du site, voir globals.css) passe derrière toute la
          grille, et le texte qui défile disparaît bien en dessous.
          Couvre tout le conteneur (inset-0), y compris sa marge haute de
          14px (py-[14px] plus bas, avant la première tuile) : un essai
          précédent laissait cette bande de 14px transparente, ce qui
          laissait justement passer un filet de contenu (ex. les flèches
          d'un carrousel photo de "Réalisations") juste au-dessus de la
          grille — corrigé le 28/09/2026, capture d'écran annotée à
          l'appui. Toujours montée (plus de montage conditionnel sur
          isExpanded) et pilotée par opacity, pour s'estomper en 1,5s en
          même temps que la grille se déploie (demandé par Aurélie le
          23/10/2026) plutôt que d'apparaître/disparaître d'un coup. */}
      {!hasPhotoBackground && (
        <div
          aria-hidden="true"
          className={cn(
            'nav-canson absolute inset-0 transition-opacity duration-[1500ms] ease-in-out',
            isExpanded ? 'opacity-100' : 'opacity-0'
          )}
        />
      )}
      <div className="relative flex flex-col items-center">
        {showToggle && (
          // Poignée sans fond propre (retiré le 23/10/2026, demande
          // d'Aurélie) : seule la croix doit se voir, pas de pastille
          // ni de texture derrière elle. La zone cliquable (h-10 w-14)
          // reste plus grande que l'icône pour un clic confortable.
          // appearance-none/bg-transparent/border-0/p-0 ajoutés le
          // 25/10/2026 (Aurélie a vu, sur Safari macOS en local, un cadre
          // beige avec des coins en accolade autour de la croix, et la
          // poignée bien plus haute que prévu) : Tailwind v4 ne neutralise
          // plus l'apparence native des boutons par défaut (contrairement à
          // v3) -- Safari appliquait donc son bouton système natif (fond,
          // bordure, padding), qui ignorait la taille h-10/w-14 voulue.
          // Seul ce bouton-ci était concerné : c'est le seul du site sans
          // aucune classe de fond/bordure, les autres boutons masquent déjà
          // ce rendu natif par leur propre fond.
          <button
            type="button"
            onClick={() => {
              setIsOpen((v) => !v)
              if (isPeeking) {
                setIsPeeking(false)
                try {
                  localStorage.setItem(CROIX_SEEN_STORAGE_KEY, '1')
                } catch {
                  // Navigation privée / stockage bloqué : tant pis, ce
                  // n'est qu'un signal visuel, pas une donnée critique.
                }
              }
            }}
            aria-expanded={isOpen}
            aria-label={isOpen ? 'Masquer les onglets' : 'Afficher les onglets'}
            className="relative flex h-10 w-14 appearance-none items-center justify-center border-0 bg-transparent p-0 text-foreground transition-opacity hover:opacity-70"
          >
            {/* Croix occitane a la place du chevron (23/10/2026, demande
                d'Aurelie, maquette validee), ajustee le meme jour (icone 2x
                plus grosse, sans fond, rotation sur 1.5s au rythme de la
                grille) : -rotate-180 (et non rotate-180) pour que
                l'ouverture tourne dans le sens inverse des aiguilles d'une
                montre et la fermeture dans le sens des aiguilles d'une
                montre, comme demande. La croix etant symetrique, son
                apparence au repos est identique ouverte/fermee ; seul le
                demi-tour signale l'action. Voir .icon-croix-occitane dans
                globals.css. */}
            {/* Halo flou derrière la croix (demandé par Aurélie le
                23/10/2026) : un rond flou, un peu plus grand que la
                croix, aux contours progressifs (jamais nets) -- un
                dégradé radial qui s'estompe vers la transparence, encore
                adouci par un flou CSS, plutôt qu'un cercle plein.
                Masqué sur fond beige canson uni (showHalo plus haut,
                précisé par Aurélie juste après la mise en place du
                halo) : visible seulement quand du texte ou une photo
                passe dessous, pas sur un simple aplat de couleur. */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute left-1/2 top-1/2 h-[64px] w-[64px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-md transition-opacity duration-[1500ms] ease-in-out',
                showHalo ? 'opacity-100' : 'opacity-0'
              )}
              style={{
                background:
                  'radial-gradient(circle, rgba(115,52,63,0.16) 0%, rgba(115,52,63,0.07) 45%, rgba(115,52,63,0) 75%)',
              }}
            />
            {/* Croix occitane, agrandie d'un tiers (23/10/2026, demande
                d'Aurélie : 32px -> ~43px). Couleur fixe (ne suit plus le
                thème via currentColor) : blanche sur l'accueil, pour
                rester lisible sur la photo plein écran -- rouge bordeaux
                #73343F (palette Argile "invités", voir src/lib/colors.ts)
                partout ailleurs. */}
            <span className="relative h-[43px] w-[43px] shrink-0">
              {/* Interieur rempli en beige canson (27/10/2026, demande
                  d'Aurelie), sur tous les onglets SAUF l'accueil -- la
                  photo doit continuer a se voir au travers des trous de
                  la croix sur l'accueil (voir .icon-croix-occitane-fill
                  dans globals.css pour le detail du calque). Derriere
                  le contour (icon-croix-occitane) ci-dessous, meme
                  rotation pour rester alignee pendant l'ouverture. */}
              {!hasPhotoBackground && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'icon-croix-occitane-fill absolute inset-0 text-background transition-transform duration-[1500ms] ease-in-out',
                    isPeeking ? 'icon-croix-occitane-spin' : isOpen && '-rotate-180'
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  'icon-croix-occitane absolute inset-0 transition-transform duration-[1500ms] ease-in-out',
                  hasPhotoBackground ? 'text-white' : 'text-[#73343F]',
                  isPeeking ? 'icon-croix-occitane-spin' : isOpen && '-rotate-180'
                )}
              />
            </span>
          </button>
        )}
        {/* Déploiement progressif sur 1,5s (demandé par Aurélie le
            23/10/2026, comme la maquette) : la grille reste toujours
            montée et c'est grid-template-rows qui anime 0fr -> 1fr
            (plutôt qu'un max-height deviné), le <nav> en overflow-hidden
            masquant les tuiles tant que la ligne est à 0fr. */}
        <div
          className={cn(
            'grid w-full transition-[grid-template-rows] duration-[1500ms] ease-in-out',
            isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <nav
            className={cn(
              'grid grid-cols-3 gap-[14px] overflow-hidden px-4 py-[14px] transition-opacity duration-[1500ms] ease-in-out',
              isExpanded ? 'opacity-100' : 'opacity-0'
            )}
          >
            {tiles.map((tile) => {
              const badge = tile.href === '/dashboard/taches' ? badges.taches : tile.href === '/dashboard/realisations' ? badges.realisations : null
              return (
                <Link
                  key={tile.href}
                  href={tile.href}
                  // Texte centré (horizontalement et verticalement) dans chaque
                  // tuile, demandé par Nicolas le 27/09/2026 — auparavant aligné à
                  // gauche (pl-4 pr-2 + items-center ne centrait que verticalement).
                  className="relative flex min-h-[90px] items-center justify-center bg-card px-2 text-center text-sm uppercase tracking-wide text-foreground hover:opacity-70 transition-opacity md:min-h-28 md:text-base"
                >
                  {tile.label}
                  {badge && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold',
                        shouldUseWhiteText(badge.color) ? 'text-white' : 'text-foreground'
                      )}
                      style={{ backgroundColor: badge.color }}
                    >
                      {badge.count}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
        </div>
      </div>
    </div>
  )
}
