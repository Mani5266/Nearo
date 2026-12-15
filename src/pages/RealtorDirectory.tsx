import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ErrorBanner } from '@/components/ErrorBanner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { RealtorFormDialog } from '@/components/RealtorFormDialog'
import { fetchRealtors, deleteRealtor, updateRealtor, removeAllRealtors } from '@/services/realtorService'
import { formatDateOnly } from '@/lib/utils'
import { hasValidCoordinates } from '@/lib/validation'
import type { Realtor } from '@/types'

function RealtorActions({ realtor, onEdit, onToggle, onDelete }: {
  realtor: Realtor
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit / fix coordinates" aria-label="Edit realtor" onClick={onEdit}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8" title={realtor.is_active ? 'Deactivate' : 'Activate'} aria-label={realtor.is_active ? 'Deactivate realtor' : 'Activate realtor'} onClick={onToggle}>
        <Power className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete" aria-label="Delete realtor" onClick={onDelete}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}

export default function RealtorDirectory() {
  const [reelsters, setReelsters] = useState<Realtor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Realtor | null>(null)
  const [deleting, setDeleting] = useState<Realtor | null>(null)
  const [deleteAll, setDeleteAll] = useState(false)

  const load = async () => {
    setError('')
    try {
      setReelsters(await fetchRealtors())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load reelsters.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return reelsters.filter((realtor) => {
      const matchesSearch = !query || realtor.name.toLowerCase().includes(query) || realtor.phone.includes(query)
      const matchesFilter = filter === 'all' || (filter === 'active' ? realtor.is_active : !realtor.is_active)
      return matchesSearch && matchesFilter
    })
  }, [reelsters, search, filter])

  const handleDelete = async () => {
    if (!deleting) return
    try {
      await deleteRealtor(deleting.id)
      toast.success('Reelster deleted.')
      setDeleting(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the reelster.')
      setDeleting(null)
    }
  }

  const handleToggle = async (realtor: Realtor) => {
    if (!realtor.is_active && !hasValidCoordinates(realtor.latitude, realtor.longitude)) {
      toast.error('Add valid latitude and longitude before activating this realtor.')
      return
    }
    try {
      await updateRealtor(realtor.id, {
        name: realtor.name,
        phone: realtor.phone,
        address: realtor.address,
        latitude: realtor.latitude,
        longitude: realtor.longitude,
        is_active: !realtor.is_active,
        external_id: realtor.external_id,
      })
      toast.success(realtor.is_active ? 'Reelster deactivated.' : 'Reelster activated.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the realtor.')
    }
  }

  const handleDeleteAll = async () => {
    await removeAllRealtors()
    await load()
    toast.success('All realtors deleted.')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Reelsters · {reelsters.length}</p>
          <h1 className="mt-1 text-3xl">Realtors</h1>
        </div>
          <Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus className="h-4 w-4" /> Add reelster</Button>
        <Button variant="destructive" onClick={() => setDeleteAll(true)}>
          {deleteAll ? 'Delete confirmed' : 'Delete all realtors'}
        </Button>
      </div>

      <ErrorBanner message={error} />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>All reelsters</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input className="w-full sm:w-56" placeholder="Search name or phone…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No reelsters match your filters. Add one manually or import an Excel file.</p>
          ) : (
            <>
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Coordinates</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((realtor) => (
                  <TableRow key={realtor.id}>
                    <TableCell className="font-medium">{realtor.name}</TableCell>
                    <TableCell><a href={`tel:${realtor.phone}`} className="text-primary hover:underline">{realtor.phone}</a></TableCell>
                    <TableCell className="max-w-[220px] truncate text-muted-foreground">{realtor.address || '—'}</TableCell>
                    <TableCell><Badge variant={realtor.is_active ? 'success' : 'secondary'}>{realtor.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                    <TableCell>
                      {hasValidCoordinates(realtor.latitude, realtor.longitude) ? (
                        <span className="text-xs text-muted-foreground">{realtor.latitude?.toFixed(4)}, {realtor.longitude?.toFixed(4)}</span>
                      ) : (
                        <Badge variant="warning">Missing</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDateOnly(realtor.updated_at)}</TableCell>
                    <TableCell className="text-right">
                      <RealtorActions
                        realtor={realtor}
                        onEdit={() => { setEditing(realtor); setFormOpen(true) }}
                        onToggle={() => void handleToggle(realtor)}
                        onDelete={() => setDeleting(realtor)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <div className="space-y-3 md:hidden">
              {filtered.map((realtor) => (
                <div key={realtor.id} className="rounded-lg border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold">{realtor.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{realtor.address || '—'}</div>
                    </div>
                    <RealtorActions
                      realtor={realtor}
                      onEdit={() => { setEditing(realtor); setFormOpen(true) }}
                      onToggle={() => void handleToggle(realtor)}
                      onDelete={() => setDeleting(realtor)}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <a href={`tel:${realtor.phone}`} className="tabular text-sm font-medium text-primary">{realtor.phone}</a>
                    <Badge variant={realtor.is_active ? 'success' : 'secondary'}>{realtor.is_active ? 'Active' : 'Inactive'}</Badge>
                    {!hasValidCoordinates(realtor.latitude, realtor.longitude) && <Badge variant="warning">No coordinates</Badge>}
                  </div>
                  <div className="tabular mt-2 text-xs text-muted-foreground">
                    {hasValidCoordinates(realtor.latitude, realtor.longitude)
                      ? `${realtor.latitude?.toFixed(4)}, ${realtor.longitude?.toFixed(4)} · `
                      : ''}{formatDateOnly(realtor.updated_at)}
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </CardContent>
      </Card>

      <RealtorFormDialog open={formOpen} onOpenChange={setFormOpen} realtor={editing} onSaved={load} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => { if (!open) setDeleting(null) }}
        title="Delete this realtor?"
        description={`${deleting?.name ?? ''} will be removed from the directory. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
      />
      <ConfirmDialog
        open={deleteAll}
        onOpenChange={(open) => { if (!open) setDeleteAll(false) }}
        title="Delete all realtors?"
        description="All existing realtor records will be permanently removed from the directory. This cannot be undone."
        confirmLabel="Delete all"
        onConfirm={handleDeleteAll}
      />
    </div>
  )
}
