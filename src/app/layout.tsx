import type { Metadata, Viewport } from 'next'
import { EB_Garamond } from 'next/font/google'
import './globals.css'
import { isThemeVampireActif } from '@/lib/theme-vampire'
import { cn } from '@/lib/utils'

// Police unique du site : EB Garamond, demandée par Nicolas le 27/09/2026
// pour remplacer Bahnschrift partout (d'abord utilisée seulement pour le
// logo "La Bâtisse" de la page de connexion, désormais généralisée à
// l'entièreté du site — Bahnschrift.ttf n'est plus importé nulle part).
// Chargée en graisse "variable" (axe 400-800, EB Garamond n'existe pas en
// dessous de 400) via next/font/google : Next.js télécharge et
// auto-héberge les fichiers de police au build, aucune requête vers
// Google au chargement de la page. Les graisses Tailwind se mappent
// directement sur l'axe de la police (font-normal=400, font-medium=500,
// font-semibold=600, font-bold=700, font-extrabold=800) — seul
// font-light (300, utilisé à quelques endroits) n'a pas d'équivalent
// plus fin que le Regular chez EB Garamond, le navigateur retombe donc
// sur 400 pour ces cas-là (limite de la police, pas un bug).
const ebGaramond = EB_Garamond({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-eb-garamond',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'La Bâtisse',
  description: 'Gestion de la maison familiale La Bâtisse à Chalabre',
  // Site privé familial, jamais destiné à apparaître dans un moteur de
  // recherche (27/10/2026, demande d'Aurélie) -- voir aussi
  // src/app/robots.ts (fichier robots.txt, même intention), qui couvre
  // en plus l'exploration (pas seulement l'indexation) par les robots
  // qui le respectent.
  robots: { index: false, follow: false },
}

// Zoom natif du navigateur (pincement, double-tap) desactive sur tout le
// site (25/10/2026, demande d'Aurelie : "ne permet pas de zoom, il faut
// que le format reste le meme comme sur une application") -- userScalable
// a false + maximumScale a 1 genere la meta viewport equivalente a
// `maximum-scale=1, user-scalable=no`. Sans effet sur le pincement des
// plans (PlanViewer.tsx/FullscreenPlanViewer), qui est un mecanisme JS
// maison totalement independant du zoom natif de la page -- voir la
// demande d'Aurelie, qui precise explicitement de le conserver.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Theme temporaire "soiree vampire" (voir src/lib/theme-vampire.ts) :
  // classe posee ici, cote serveur, pendant que la fenetre est active --
  // s'enleve toute seule le 16/01/2027 sans qu'il faille revenir y
  // toucher (voir globals.css, html.theme-vampire, et les autres usages
  // de isThemeVampireActif dans TopBanner.tsx, dashboard/page.tsx et
  // auth/login/page.tsx).
  const themeVampireActif = isThemeVampireActif()

  return (
    <html lang="fr" className={cn(ebGaramond.variable, themeVampireActif && 'theme-vampire')}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
