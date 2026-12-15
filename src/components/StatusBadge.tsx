import { Badge, type BadgeProps } from '@/components/ui/badge'
import type { AvailabilityStatus } from '@/types'

const VARIANTS: Record<AvailabilityStatus, BadgeProps['variant']> = {
  'Not Contacted': 'secondary',
  Available: 'success',
  Busy: 'warning',
  Unavailable: 'destructive',
  'No Response': 'outline',
}

export function StatusBadge({ status }: { status: AvailabilityStatus }) {
  return <Badge variant={VARIANTS[status]}>{status}</Badge>
}
