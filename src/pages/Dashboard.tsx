import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ErrorBanner } from '@/components/ErrorBanner'
import { fetchRealtors } from '@/services/realtorService'
import { fetchShoots } from '@/services/shootService'
import { formatDateTime } from '@/lib/utils'
import { hasValidCoordinates } from '@/lib/validation'
import type { Realtor, Shoot } from '@/types'

export default function Dashboard() {
  const [reelsters, setReelsters] = useState<Realtor[]>([])
  const [shoots, setShoots] = useState<Shoot[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([fetchRealtors(), fetchShoots()])
      .then(([r, s]) => { if (active) { setReelsters(r); setShoots(s) } })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Could not load data.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const active = reelsters.filter((r) => r.is_active)
  const withCoords = reelsters.filter((r) => hasValidCoordinates(r.latitude, r.longitude))

  const stats = [
    { label: 'Active reelsters', value: active.length },
    { label: 'With coordinates', value: withCoords.length },
    { label: 'Total shoots', value: shoots.length },
  ]

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-1 text-3xl">Dashboard</h1>
        </div>
        <Button asChild><Link to="/shoots/new"><PlusCircle className="h-4 w-4" /> New Shoot</Link></Button>
      </header>

      <ErrorBanner message={error} />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {stats.map(({ label, value }) => (
              <Card key={label} className="border-t-2 border-t-primary">
                <CardContent className="p-5">
                  <p className="eyebrow">{label}</p>
                  <p className="tabular mt-2 text-4xl leading-none">{value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="text-xl">Recent shoots</h2>
              <Button asChild variant="link" size="sm"><Link to="/shoots">View all <ChevronRight className="h-4 w-4" /></Link></Button>
            </div>
            <CardContent className="p-0">
              {shoots.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  No shoots yet. <Link to="/shoots/new" className="font-medium text-primary hover:underline">Create one</Link>.
                </div>
              ) : (
                <div className="divide-y">
                  {shoots.slice(0, 10).map((shoot) => (
                    <Link key={shoot.id} to={`/shoots/${shoot.id}`} className="group flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-accent/50">
                      <div>
                        <div className="font-medium">{formatDateTime(shoot.created_at)}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{shoot.latitude.toFixed(4)}, {shoot.longitude.toFixed(4)}</div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
