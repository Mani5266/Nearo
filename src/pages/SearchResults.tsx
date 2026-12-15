import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, ChevronLeft, Phone, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorBanner } from '@/components/ErrorBanner'
import { StatusBadge } from '@/components/StatusBadge'
import { MapLinks } from '@/components/MapLinks'
import { OSM_ATTRIBUTION } from '@/lib/supabase'
import { rankNearbyRealtors } from '@/lib/distance'
import { formatDateTime, formatDistance } from '@/lib/utils'
import { fetchRealtors } from '@/services/realtorService'
import { fetchShoot, fetchStatuses, saveStatus } from '@/services/shootService'
import { AVAILABILITY_STATUSES, type AvailabilityStatus, type Realtor, type Shoot, type ShootRealtorStatus } from '@/types'

export default function SearchResults() {
  const { id = '' } = useParams()
  const [shoot, setShoot] = useState<Shoot | null>(null)
  const [reelsters, setReelsters] = useState<Realtor[]>([])
  const [statuses, setStatuses] = useState<ShootRealtorStatus[]>([])
  const [notesById, setNotesById] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [s, r, st] = await Promise.all([fetchShoot(id), fetchRealtors(), fetchStatuses(id)])
      setShoot(s)
      setReelsters(r)
      setStatuses(st)
      setNotesById(Object.fromEntries(st.map((entry) => [entry.realtor_id, entry.notes ?? ''])))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this shoot.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [id])

  const results = useMemo(
    () => (shoot ? rankNearbyRealtors(shoot, reelsters, statuses) : []),
    [shoot, reelsters, statuses],
  )

  const update = async (realtorId: string, status: AvailabilityStatus) => {
    if (!shoot) return
    setSavingId(realtorId)
    setError('')
    try {
      await saveStatus({ shoot_id: shoot.id, realtor_id: realtorId, status, notes: notesById[realtorId] ?? '' })
      setStatuses((current) => {
        const existing = current.find((entry) => entry.realtor_id === realtorId)
        if (existing) {
          return current.map((entry) =>
            entry.realtor_id === realtorId
              ? { ...entry, status, notes: notesById[realtorId] || null, updated_at: new Date().toISOString() }
              : entry,
          )
        }
        return [...current, {
          id: `pending-${realtorId}`,
          shoot_id: shoot.id,
          realtor_id: realtorId,
          status,
          notes: notesById[realtorId] || null,
          updated_at: new Date().toISOString(),
        }]
      })
      toast.success(`Status saved: ${status}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save status.'
      setError(message)
      toast.error(message)
    } finally {
      setSavingId(null)
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading shoot…</p>

  if (!shoot) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error || 'This shoot could not be found.'} />
        <Button asChild variant="outline"><Link to="/shoots">Back to shoot history</Link></Button>
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <header>
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2"><Link to="/shoots"><ChevronLeft className="h-4 w-4" /> History</Link></Button>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Shoot results</p>
            <h1 className="mt-1 text-3xl">Nearest first</h1>
            <p className="mt-2 text-xs text-muted-foreground">
              {shoot.latitude.toFixed(6)}, {shoot.longitude.toFixed(6)} · {formatDateTime(shoot.created_at)}
            </p>
          </div>
          <Button asChild variant="outline" size="sm"><Link to="/shoots/new">New Shoot</Link></Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <span className="text-sm font-medium">{results.length} realtor{results.length === 1 ? '' : 's'}</span>
          <span className="text-xs text-muted-foreground">Approx. straight-line distance, not road distance</span>
          <MapLinks latitude={shoot.latitude} longitude={shoot.longitude} label="Client location" compact />
        </div>
      </header>

      <ErrorBanner message={error} />

      {results.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">
          No active reelsters with valid coordinates were found. Add coordinates in the Realtor Directory.
        </CardContent></Card>
      ) : (
        <div className="scroll-area max-h-[65vh] space-y-3 overflow-y-auto pr-2">
          {results.map((realtor, index) => (
            <Card key={realtor.id} className="transition-shadow hover:shadow-md">
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="tabular text-2xl leading-none text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{realtor.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{realtor.address || 'No address recorded'}</div>
                  </div>
                  <div className="ml-auto shrink-0 text-right">
                    <div className="tabular text-xl leading-none">{formatDistance(realtor.distanceKm)}</div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
                  <StatusBadge status={realtor.status} />
                  <Button asChild size="sm" className="w-full sm:w-auto">
                    <a href={`tel:${realtor.phone}`}><Phone className="h-3.5 w-3.5" /> Call {realtor.phone}</a>
                  </Button>
                  <MapLinks latitude={realtor.latitude as number} longitude={realtor.longitude as number} compact className="ml-auto" />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {AVAILABILITY_STATUSES.map((status) => (
                    <Button
                      key={status}
                      size="sm"
                      variant={realtor.status === status ? 'default' : 'outline'}
                      className="h-7 px-2 text-xs"
                      disabled={savingId === realtor.id}
                      onClick={() => void update(realtor.id, status)}
                    >
                      {realtor.status === status && <Check className="h-3 w-3" />}{status}
                    </Button>
                  ))}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <Input
                    aria-label={`Call notes for ${realtor.name}`}
                    className="h-8 text-xs"
                    value={notesById[realtor.id] ?? ''}
                    onChange={(e) => setNotesById((current) => ({ ...current, [realtor.id]: e.target.value }))}
                    placeholder="Call note…"
                  />
                  <Button size="icon" variant="secondary" className="h-8 w-8 shrink-0" aria-label="Save note" disabled={savingId === realtor.id} onClick={() => void update(realtor.id, realtor.status)}>
                    <Save className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{OSM_ATTRIBUTION}</p>
    </div>
  )
}
