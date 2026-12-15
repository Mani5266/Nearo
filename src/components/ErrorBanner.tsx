import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ErrorBanner({ message, className }: { message: string; className?: string }) {
  if (!message) return null
  return (
    <div className={cn('flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive', className)} role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="whitespace-pre-wrap">{message}</span>
    </div>
  )
}
