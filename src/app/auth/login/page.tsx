'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { authErrorMessage } from '@/lib/auth/error-message'
import { usePageRestored } from '@/lib/use-page-restored'
import { createClient } from '@/lib/supabase/client'
import { createEmailLinkClient } from '@/lib/supabase/email-link-client'
import { coloredTextureStyle } from '@/lib/colors'
import { isThemeVampireActif } from '@/lib/theme-vampire'
import { cn } from '@/lib/utils'
import { Eye, EyeOff } from 'lucide-react'

// Codes set by /auth/callback when a Google or email link fails.
// (connexion Google remise en place le 07/10/2026, voir plus bas.)
const callbackErrors: Record<string, string> = {
  oauth: 'La connexion Google a échoué. Veuillez réessayer.',
  exchange: 'Session impossible à ouvrir. Veuillez vous reconnecter.',
  otp: 'Ce lien a expiré ou a déjà été utilisé. Essaie de te connecter.',
  invalid: 'Lien de connexion invalide.',
}

function CallbackError() {
  const code = useSearchParams().get('error')
  if (!code) return null
  return (
    <p className="text-sm text-red-600 mt-3 text-center">
      {callbackErrors[code] ?? 'La connexion a échoué. Veuillez réessayer.'}
    </p>
  )
}

// Page de connexion — refonte du 27/09/2026 demandée par Nicolas à partir
// d'un montage précis qu'il a fourni (voir points-a-regler-avec-louis.md).
// Nouvelle direction artistique, format mobile d'abord :
// - nouvelle photo de fond (fournie par Nicolas), désaturée de 20 %
//   (Pillow, ImageEnhance.Color(0.8) — corrigé le 27/09/2026, la
//   première passe était à -30 %) une seule fois au moment de la
//   préparer, pas en CSS/JS à l'affichage ;
// - nouveau dessin de la bâtisse (PNG détouré, plus détaillé que l'ancien
//   tracé SVG de BatisseMark.tsx — celui-ci n'est PAS touché ici, il reste
//   utilisé ailleurs sur le site tant que ce n'est pas décidé) ;
// - wordmark "LA BÂTISSE" en EB Garamond Regular, tracking 0.1em (= 100 en
//   unités Photoshop, cf. layout.tsx) ;
// - carte crème (email/mot de passe, couleur #F5F1EF pipettée sur le
//   montage) + pastille "SE CONNECTER" dans la teinte olive sombre
//   pipettée sur le montage (#393F2F — légèrement plus verte que le noir
//   --foreground utilisé pour les autres pastilles du site, couleur
//   dédiée à cette page pour coller précisément au montage), légèrement
//   plus large que la carte au-dessus, comme sur le montage ;
// - "Mot de passe oublié" / "S'inscrire" en blanc directement sur la
//   photo, sous la carte.
// Le format bureau/paysage n'est pas encore retravaillé (Nicolas a
// explicitement demandé de commencer par le mobile) : au-delà de md, la
// mise en page reprend telle quelle les classes mobiles pour l'instant,
// à reprendre lors du prochain passage.
//
// Retouches du 27/09/2026 (retours à chaud de Nicolas sur le premier
// rendu) : logo agrandi avec le même espacement dessin/texte qu'entre
// les deux lignes de texte ; placeholders des champs en gris clair
// (text-gray-400) ; carte email/mot de passe moins haute (py-2 au lieu
// de py-3), pastille "SE CONNECTER" moins haute (py-3 au lieu de py-4) ;
// recadrage de la photo pour centrer la bâtisse visible au loin, garder
// le logo intégralement sur le ciel bleu et laisser le village visible
// en dessous (voir les règles de cadrage détaillées sur le commentaire
// de la photo de fond ci-dessous).
export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  usePageRestored(setLoading)
  usePageRestored(setGoogleLoading)
  const supabase = createClient()

  // Theme temporaire "soiree vampire" (voir src/lib/theme-vampire.ts) :
  // bascule automatique par date -- cette page reprend sa photo, son
  // logo et ses couleurs habituels des que la fenetre se termine, sans
  // qu'il faille revenir y toucher.
  const vampireActif = isThemeVampireActif()

  // Position de la photo de fond du theme vampire, calculee en live.
  // Demande de Nicolas le
  // 03/12 : fixer un ecart constant EN PIXELS entre le bas du sous-titre
  // "Chalabre - 11230" et le haut de l'escalier sur la photo, qui reste
  // le meme "sur n'importe quel format" (desktop large/bas, mobile
  // etroit/haut...). Un simple backgroundPosition en % ne peut pas
  // garantir ca : avec `cover`, un ecran etroit et haut (mobile) est deja
  // cale par la HAUTEUR (aucune marge de rognage vertical disponible),
  // alors qu'un ecran large et bas (desktop) est cale par la LARGEUR
  // (marge de rognage vertical importante) -- la meme valeur en % n'a
  // donc pas du tout le meme effet visuel selon le format. Solution :
  // calculer a chaque resize le zoom minimal necessaire (>= celui de
  // `cover`) pour qu'il existe assez de marge verticale afin de placer
  // precisement le haut de l'escalier a GAP_PX sous le sous-titre, puis
  // en deduire backgroundSize + backgroundPosition en pixels.
  const subtitleRef = useRef<HTMLParagraphElement>(null)
  const [vampireBgStyle, setVampireBgStyle] = useState<{ backgroundSize: string; backgroundPosition: string }>({
    backgroundSize: 'cover',
    backgroundPosition: 'center 38%',
  })

  useEffect(() => {
    // Dimensions reelles du fichier /images/login-bg-vampire-test.jpg.
    const IMG_W = 1024
    const IMG_H = 1536
    // Haut de l'escalier (bas de la porte vitree / premiere marche),
    // mesure dans ce fichier source.
    const STAIR_TOP_Y = 560
    // Ecart voulu, mesure par Aurelie sur la capture annotee de Nicolas
    // du 03/12 (ligne verte sous "Chalabre - 11230").
    const GAP_PX = 22

    function updateVampireBg() {
      const subtitle = subtitleRef.current
      if (!subtitle) return
      const subtitleBottom = subtitle.getBoundingClientRect().bottom
      const W = window.innerWidth
      const H = window.innerHeight
      const targetY = subtitleBottom + GAP_PX

      const coverScale = Math.max(W / IMG_W, H / IMG_H)
      const scaleForOffsetAtLeastZero = targetY > 0 ? targetY / STAIR_TOP_Y : 0
      const scaleForOffsetWithinExcess = (H - targetY) / (IMG_H - STAIR_TOP_Y)
      const scale = Math.max(coverScale, scaleForOffsetAtLeastZero, scaleForOffsetWithinExcess, 0.0001)

      const scaledW = IMG_W * scale
      const scaledH = IMG_H * scale
      const offsetY = STAIR_TOP_Y * scale - targetY
      const offsetX = (scaledW - W) / 2

      setVampireBgStyle({
        backgroundSize: `${scaledW}px ${scaledH}px`,
        backgroundPosition: `${-offsetX}px ${-offsetY}px`,
      })
    }

    updateVampireBg()
    window.addEventListener('resize', updateVampireBg)
    return () => window.removeEventListener('resize', updateVampireBg)
  }, [])

  // Connexion Google — remise en place le 07/10/2026 à la demande de
  // Nicolas (voir le commentaire équivalent dans register/page.tsx pour
  // le contexte complet). Style propre à cette page (bouton clair sur la
  // photo, pas de composant Button partagé), cohérent avec le reste de
  // sa mise en page plutôt qu'avec le style shadcn par défaut.
  const handleGoogleLogin = async () => {
    setGoogleLoading(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) {
      setError('La connexion Google est indisponible pour le moment.')
      setGoogleLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setNotice(null)
    setUnconfirmed(false)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(authErrorMessage(error))
      setUnconfirmed(error.code === 'email_not_confirmed')
      setLoading(false)
    } else {
      // Vraie navigation : le navigateur affiche sa progression, et aucun
      // cache de la session déconnectée ne survit.
      window.location.assign('/dashboard')
    }
  }

  const handleResend = async () => {
    setLoading(true)
    setError(null)
    const { error } = await createEmailLinkClient().auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    })
    setLoading(false)
    if (error) {
      setError(authErrorMessage(error))
      return
    }
    setUnconfirmed(false)
    setNotice('Un nouveau lien vient de partir. Pense à regarder dans les spams.')
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Photo de fond — plein écran, déjà désaturée -20 % côté fichier
          (voir commentaire ci-dessus, fichier source 2000×1114). Règles de
          cadrage fixées par Nicolas le 27/09/2026 (à conserver pour toute
          future retouche) :
            1. la bâtisse visible au loin sur la photo doit être
               parfaitement centrée dans la largeur ;
            2. le logo (dessin + "LA BÂTISSE" + "CHALABRE - 11230") doit
               être intégralement sur le ciel bleu, sans toucher la ligne
               de montagnes — quitte à « abaisser » la photo (montrer une
               portion plus basse du fichier source) pour dégager assez de
               ciel ;
            3. le village de Chalabre doit rester visible entre la bâtisse
               et la carte email/mot de passe.
          `background-size: auto 110%` + `background-position: 50.5% 87%`
          est le compromis trouvé entre ces trois contraintes compte tenu
          de la hauteur de bloc logo + carte de cette mise en page mobile :
          un zoom plus fort dégage plus de ciel mais recadre la bâtisse
          sous la carte, un zoom plus faible remonte les montagnes derrière
          le texte. Si la mise en page du haut ou de la carte change, ces
          valeurs sont à recalculer.
          Remontée de 15px le 25/10/2026 (demande d'Aurélie : "deplace la
          photo de fond vers le haut de 15 pixels") : ajout d'un terme
          calc(... - 15px) sur l'axe vertical plutôt qu'un nouveau
          pourcentage, pour un décalage fixe en pixels identique à
          n'importe quelle hauteur d'écran (un delta en % varierait avec
          la hauteur du viewport). Redescendue de 4px le même jour
          (demande d'Aurélie : "baisse de 4 pixel, l'image de fond") :
          calc(... - 15px) -> calc(... - 11px). */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: vampireActif ? "url('/images/login-bg-vampire-test.jpg')" : "url('/images/login-bg-mobile.jpg')",
            ...(vampireActif ? vampireBgStyle : { backgroundSize: 'auto 110%', backgroundPosition: '51.6% calc(87% - 11px)' }),
          }}
        />
      </div>

      {/* Logo + wordmark + tagline, centrés en haut. */}
      <div className="flex flex-col items-center px-6 pt-[71px] text-center md:pt-20">
        <Image
          src={vampireActif ? "/images/logo-batisse-blanc-vampire-test.png" : "/images/logo-batisse-drawing.png"}
          alt="La Bâtisse"
          width={1897}
          height={652}
          priority
          className="h-auto w-[60%] max-w-[244px]"
        />
        {/* Même espace entre le dessin et "La Bâtisse" qu'entre "La
            Bâtisse" et "Chalabre - 11230" (demandé par Nicolas le
            27/09/2026) : les deux utilisent mt-2. */}
        <h1 className={cn('mt-2 font-serif text-5xl uppercase tracking-[0.1em] md:text-6xl', vampireActif ? 'text-white' : 'text-foreground')}>
          La Bâtisse
        </h1>
        <p ref={subtitleRef} className={cn('mt-2 font-serif text-sm uppercase tracking-[0.25em] md:text-base', vampireActif ? 'text-white' : 'text-foreground')}>
          Chalabre - 11230
        </p>
      </div>

      {/* Espace ouvert sur la photo, pousse le formulaire vers le bas. */}
      <div className="flex-1" />

      {/* Formulaire. */}
      <form onSubmit={handleLogin} className="pb-8">
        <Suspense fallback={null}>
          <CallbackError />
        </Suspense>

        {/* Carte + pastilles + liens du bas, décalés ensemble de 4px
            (25/10/2026, demande d'Aurélie : "baisse de 4 pixel [...]
            toutes les pastilles et textes du bas") : mt-1 = 4px
            (échelle Tailwind, 1 = 0.25rem), appliqué une seule fois sur
            ce wrapper plutôt que sur chaque élément individuellement. */}
        <div className="mt-1">
        {/* Bureau (md+) : largeur des 2 pastilles (carte + bouton) alignée
            au pixel sur la largeur réelle du mot "La Bâtisse" du logo
            (370px mesurés à text-6xl, voir h1 plus haut) plutôt que
            max-w-sm (384px, approximatif) -- demandé par Nicolas le
            07/10/2026. Si la taille/le tracking du wordmark change, cette
            valeur est à remesurer.
            Carte crème : champs email / mot de passe. Hauteur totale
            réduite d'un quart le 07/10/2026 à la demande de Nicolas (104px
            -> 78px mesurés en mobile, 375px de large) : même levier que la
            retouche du 27/09/2026 ci-dessus ("py-2 au lieu de py-3"), en
            resserrant encore le padding du cadre (py-2 -> py-[3px]) et de
            chaque champ (py-2 -> py-1), sans toucher à la taille du texte
            (text-lg conservé). */}
        <div
          className={cn('mx-9 rounded-2xl px-6 py-[3px] shadow-lg md:mx-auto md:w-[370px]', !vampireActif && 'card-canson')}
          style={vampireActif ? coloredTextureStyle('#f2f6fa') : undefined}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Votre@mail"
            autoComplete="email"
            required
            className="block w-full border-0 bg-transparent py-1 font-serif text-lg text-card-foreground outline-none placeholder:text-gray-400"
          />
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe"
              autoComplete="current-password"
              required
              className="block w-full border-0 bg-transparent py-1 pr-8 font-serif text-lg text-card-foreground outline-none placeholder:text-gray-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-1 top-1/2 -translate-y-1/2 text-card-foreground/60 hover:text-card-foreground"
              tabIndex={-1}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Pastille "SE CONNECTER" — légèrement plus large que la carte
            au-dessus (comme sur le montage), même teinte que les
            pastilles noires du reste du site. Hauteur réduite d'un quart
            le 07/10/2026 à la demande de Nicolas (48px -> 36px mesurés en
            mobile : py-3 -> py-1.5, text-base conservé), tracking resserré
            de 0,15em à 0,08em au même moment (aligné sur actionPillClass,
            voir lib/utils.ts). Taille du texte réduite le 25/10/2026
            (demande d'Aurélie : "reduit un peu la taille de la police de
            'se connecter'") : text-base -> text-sm. Graisse mise en
            semi-gras le même jour (toujours Aurélie : "'se connecter'
            doit etre en semi bold") : font-semibold ajouté. */}
        <button
          type="submit"
          disabled={loading}
          className={cn(
            'mx-9 mt-4 block w-[calc(100%-4.5rem)] rounded-2xl py-1.5 text-center font-serif text-sm font-semibold uppercase tracking-[0.08em] disabled:opacity-50 md:mx-auto md:w-[370px]',
            vampireActif ? 'text-card-foreground' : 'bg-[#393F2F] text-[#F5F1EF]'
          )}
          style={vampireActif ? coloredTextureStyle('#f2f6fa') : undefined}
        >
          {loading ? 'Connexion...' : 'Se connecter'}
        </button>

        {error && <p className="mx-9 mt-3 text-sm text-red-600 md:mx-auto md:max-w-sm">{error}</p>}
        {notice && <p role="status" className="mx-9 mt-3 text-sm text-white md:mx-auto md:max-w-sm">{notice}</p>}
        {unconfirmed && (
          <button
            type="button"
            onClick={handleResend}
            disabled={loading}
            className="mx-9 mt-2 block text-sm font-semibold text-white underline disabled:opacity-50 md:mx-auto md:w-[370px] md:text-left"
          >
            Renvoyer l’e-mail de confirmation
          </button>
        )}

        {/* Séparateur "ou" + bouton Google, même largeur que la carte/
            pastille au-dessus (mx-9 ... md:w-[370px]). */}
        <div className="mx-9 mt-4 flex items-center gap-3 md:mx-auto md:w-[370px]">
          <div className="h-px flex-1 bg-white/40" />
          <span className="text-xs uppercase tracking-wide text-white/80">ou</span>
          <div className="h-px flex-1 bg-white/40" />
        </div>

        {/* "CONTINUER AVEC GOOGLE" en majuscules EB Garamond (25/10/2026,
            demande d'Aurélie) : uppercase ajouté, font-serif déjà = EB
            Garamond (voir layout.tsx, --font-eb-garamond mappée sur
            --font-sans ET --font-serif). Même taille que "SE CONNECTER"
            le même jour (toujours Aurélie : "'continuer avec google' de
            la meme taille que 'se connecter'") : text-base -> text-sm. */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleLoading}
          className={cn(
            'mx-9 mt-4 flex w-[calc(100%-4.5rem)] items-center justify-center gap-3 rounded-2xl py-1.5 text-center font-serif text-sm font-semibold uppercase text-card-foreground shadow-lg disabled:opacity-50 md:mx-auto md:w-[370px]',
            !vampireActif && 'card-canson'
          )}
          style={vampireActif ? coloredTextureStyle('#f2f6fa') : undefined}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
          {googleLoading ? 'Redirection...' : 'Continuer avec Google'}
        </button>

        {/* Liens, en blanc directement sur la photo, sous la pastille.
            En majuscules EB Garamond (25/10/2026, demande d'Aurélie) :
            font-serif (= EB Garamond) + uppercase ajoutés. Sur une seule
            ligne (même jour, demande d'Aurélie : "met 'mot de passe
            oublié' aligné a droite, et mets sur la meme ligne, aligné à
            gauche 's'inscrire'") : flex justify-between plutôt que les
            deux <p> empilés d'origine -- "S'inscrire" à gauche, "Mot de
            passe oublié" à droite. */}
        <div className="mx-9 mt-4 flex items-center justify-between font-serif text-sm uppercase font-semibold text-white md:mx-auto md:max-w-sm">
          <Link href="/auth/register" className="hover:opacity-80 transition-opacity">
            S&apos;inscrire
          </Link>
          <Link href="/auth/reset-password" className="hover:opacity-80 transition-opacity">
            Mot de passe oublié
          </Link>
        </div>
        </div>
      </form>
    </div>
  )
}
