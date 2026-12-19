import Link from 'next/link'
import { CheckCircle, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const paymentActionClass =
  'inline-flex min-h-10 w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90'

export function PaymentResult({
  ok,
  title,
  text,
  children,
}: {
  ok: boolean
  title: string
  text: string
  children: React.ReactNode
}) {
  const Icon = ok ? CheckCircle : XCircle
  return (
    <div className="mx-auto mt-16 max-w-md">
      <Card className={cn('text-center', !ok && 'border-2 border-red-600')}>
        <CardHeader>
          <div className={cn('mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full', ok ? 'bg-green-100' : 'bg-red-100')}>
            <Icon className={cn('h-7 w-7', ok ? 'text-green-600' : 'text-red-600')} aria-hidden="true" />
          </div>
          <CardTitle className={cn('text-xl', !ok && 'text-red-700')}>{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-stone-600">{text}</p>
          {children}
          <Link
            href="/dashboard"
            className="inline-flex w-full items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Retour à l&apos;accueil
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
