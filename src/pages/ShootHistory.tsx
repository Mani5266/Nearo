import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, ClipboardList, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ErrorBanner } from '@/components/ErrorBanner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { rankNearbyRealtors } from '@/lib/distance'

import { fetchRealtors } from '@/services/realtorService'
import { deleteShoot, fetchAllStatuses, fetchShoots } from '@/services/shootService'
import { AVAILABILITY_STATUSES, type Realtor, type Shoot, type ShootRealtorStatus } from '@/types'

export default function ShootHistory() {
  const [shoots, setShoots] = useState<Shoot[]>([])
  const [reelsters, setReelsters] = useState<Realtor[]>([])
  const [statuses, setStatuses] = useState<ShootRealtorStatus[]>([])
  const [deleting, setDeleting] = useState<Shoot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setError('')
    try {
      const [s, r, st] = await Promise.all([fetchShoots(), fetchRealtors(), fetchAllStatuses()])
      setShoots(s)
      setReelsters(r)
      setStatuses(st)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load shoot history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const handleDelete = async () => {
    if (!deleting) return
    try {
      await deleteShoot(deleting.id)
      toast.success('Shoot deleted.')
      setDeleting(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the shoot.')
      setDeleting(null)
    }
  }

  const summaries = useMemo(() => {
    const map = new Map<string, { count: number; statuses: Record<string, number> }>()
    for (const shoot of shoots) {
      const ids = new Set(rankNearbyRealtors(shoot, reelsters).map((realtor) => realtor.id))
      const counts: Record<string, number> = {}
      for (const status of statuses) {
        if (status.shoot_id !== shoot.id || !ids.has(status.realtor_id)) continue
        counts[status.status] = (counts[status.status] ?? 0) + 1
      }
      map.set(shoot.id, { count: ids.size, statuses: counts })
    }
    return map
  }, [shoots, reelsters, statuses])

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Archive</p>
        <h1 className="mt-1 text-3xl">Shoot History</h1>
      </div>

      <ErrorBanner message={error} />

      <Card>
        <CardHeader>
          <CardTitle>All shoots</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : shoots.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">No shoots saved yet.</div>
          ) : (
            <div className="divide-y">
              {shoots.map((shoot) => {
                const summary = summaries.get(shoot.id) ?? { count: 0, statuses: {} }
                const counts = summary.statuses
                const nearbyCount = summary.count
                return (
                  <div key={shoot.id} className="flex items-start gap-3 py-4">
                    <Link to={`/shoots/${shoot.id}`} className="group min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold">{shoot.client_name || 'Unnamed client'}</div>
                          <div className="tabular mt-1 text-xs text-muted-foreground">
                            {shoot.latitude.toFixed(4)}, {shoot.longitude.toFixed(4)}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge variant="secondary"><ClipboardList className="mr-1 h-3 w-3" /> {nearbyCount} reelsters</Badge>
                        {AVAILABILITY_STATUSES.filter((status) => counts[status]).map((status) => (
                          <Badge key={status} variant="outline">{status}: {counts[status]}</Badge>
                        ))}
                      </div>
                    </Link>
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-destructive" title="Delete shoot" aria-label="Delete shoot" onClick={() => setDeleting(shoot)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => { if (!open) setDeleting(null) }}
        title="Delete this shoot?"
        description="The shoot and its saved call statuses will be permanently removed."
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}