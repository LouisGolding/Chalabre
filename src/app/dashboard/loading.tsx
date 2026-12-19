import { Loader2 } from 'lucide-react'

export default function DashboardLoading() {
  return (
    <div role="status" className="flex justify-center py-24 text-foreground/60">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      <span className="sr-only">Chargement…</span>
    </div>
  )
}
