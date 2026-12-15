import { useMemo, useRef, useState } from 'react'
import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import { ErrorBanner } from '@/components/ErrorBanner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { OSM_ATTRIBUTION } from '@/lib/supabase'
import { geocodeAddress, geocodeCacheKey } from '@/lib/geocoding'
import { buildImportCandidates, guessColumnMapping, parseWorkbook, type ColumnMapping, type ImportField, type ParsedWorkbook } from '@/lib/excel-parser'
import { cacheGeocode, fetchGeocodeCache, fetchRealtors, removeAllRealtors, saveImportedRealtors, type ImportMode } from '@/services/realtorService'
import { hasValidCoordinates, isValidLatitude, isValidLongitude, normalizePhone, parseCoordinate } from '@/lib/validation'
import { downloadTextFile, toCsv } from '@/utils/csv'
import type { ImportCandidate } from '@/types'

type Decision = 'ready' | 'needs-coords' | 'rejected' | 'duplicate'

interface ReviewRow {
  candidate: ImportCandidate
  latitude: string
  longitude: string
  decision: Decision
  reason: string
}

const FIELDS: Array<{ key: ImportField; label: string; required: boolean }> = [
  { key: 'name', label: 'Name', required: true },
  { key: 'phone', label: 'Phone', required: true },
  { key: 'address', label: 'Address', required: false },
]

export default function ImportExcel() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedWorkbook | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>(guessColumnMapping([]))
  const [review, setReview] = useState<ReviewRow[]>([])
  const [step, setStep] = useState<'upload' | 'mapping' | 'review' | 'done'>('upload')
  const [mode, setMode] = useState<ImportMode>('add')
  const [geocode, setGeocode] = useState(true)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [replaceDialog, setReplaceDialog] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState('')
  const [deleteAll, setDeleteAll] = useState(false)

  const counts = useMemo(() => ({
    total: review.length,
    ready: review.filter((row) => row.decision === 'ready').length,
    duplicates: review.filter((row) => row.decision === 'duplicate').length,
    invalid: review.filter((row) => row.decision === 'rejected' && !/geocod/i.test(row.reason)).length,
    geocodeFailures: review.filter((row) => /geocod/i.test(row.reason)).length,
    missingCoords: review.filter((row) => row.decision === 'needs-coords').length,
  }), [review])

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError('')
    setSummary('')
    setReview([])
    try {
      const result = await parseWorkbook(file)
      setParsed(result)
      setMapping(guessColumnMapping(result.headers))
      setStep('mapping')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.')
      setParsed(null)
      setStep('upload')
    }
  }

  const handleReview = async () => {
    if (!parsed) return
    setBusy(true)
    setError('')
    try {
      const candidates = buildImportCandidates(parsed.rows, mapping)
      const [existing, cache] = await Promise.all([fetchRealtors(), geocode ? fetchGeocodeCache() : Promise.resolve(new Map())])
      const phones = new Set(existing.map((realtor) => normalizePhone(realtor.phone)))
      const rows: ReviewRow[] = []
      const newCache: Array<{ key: string; latitude: number; longitude: number; name: string }> = []

      for (const candidate of candidates) {
        let latitude = candidate.latitude
        let longitude = candidate.longitude
        const blockingIssues = candidate.issues.filter((issue) => issue !== 'Duplicate phone number in file.')
        if (blockingIssues.length > 0) {
          rows.push({ candidate, latitude: '', longitude: '', decision: 'rejected', reason: blockingIssues.join(' ') })
          continue
        }
        if (phones.has(normalizePhone(candidate.phone))) {
          rows.push({
            candidate,
            latitude: latitude?.toString() ?? '',
            longitude: longitude?.toString() ?? '',
            decision: mode === 'update' ? 'ready' : 'duplicate',
            reason: mode === 'update' ? 'Existing reelster — will be updated.' : 'Phone number already exists.',
          })
          continue
        }
        if (!hasValidCoordinates(latitude, longitude)) {
          const key = geocodeCacheKey(candidate.address)
          const cached = key ? cache.get(key) : undefined
          if (cached) {
            latitude = cached.latitude
            longitude = cached.longitude
          } else if (geocode && key) {
            const outcome = await geocodeAddress(candidate.address)
            if (outcome.ok) {
              latitude = outcome.result.latitude
              longitude = outcome.result.longitude
              newCache.push({ key, latitude, longitude, name: outcome.result.displayName })
            } else {
              rows.push({
                candidate,
                latitude: '',
                longitude: '',
                decision: 'needs-coords',
                reason: `Geocoding failed: ${outcome.error}`,
              })
              continue
            }
          } else {
            rows.push({
              candidate,
              latitude: '',
              longitude: '',
              decision: 'needs-coords',
              reason: 'No coordinates. Enter latitude and longitude manually.',
            })
            continue
          }
        }
        rows.push({
          candidate,
          latitude: latitude?.toString() ?? '',
          longitude: longitude?.toString() ?? '',
          decision: 'ready',
          reason: '',
        })
      }

      for (const entry of newCache) {
        try {
          await cacheGeocode({ query: entry.key, latitude: entry.latitude, longitude: entry.longitude, display_name: entry.name })
        } catch {
          setError('Geocoding result could not be cached. Continue with the import.')
        }
      }

      setReview(rows)
      setStep('review')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare the import.')
    } finally {
      setBusy(false)
    }
  }

  const updateRow = (index: number, field: 'latitude' | 'longitude', value: string) => {
    setReview((current) => current.map((row, rowIndex) => {
      if (rowIndex !== index) return row
      const next = { ...row, [field]: value }
      const lat = parseCoordinate(next.latitude)
      const lng = parseCoordinate(next.longitude)
      if (isValidLatitude(lat) && isValidLongitude(lng) && next.decision === 'needs-coords') {
        next.decision = 'ready'
        next.reason = ''
      }
      return next
    }))
  }

  const handleImport = async () => {
    if (mode === 'replace' && !confirmReplace) return
    const inputs = review
      .filter((row) => row.decision === 'ready')
      .map((row) => ({
        name: row.candidate.name,
        phone: normalizePhone(row.candidate.phone),
        address: row.candidate.address || null,
        latitude: parseCoordinate(row.latitude),
        longitude: parseCoordinate(row.longitude),
        is_active: true,
        external_id: row.candidate.externalId,
      }))

    if (inputs.some((input) => input.latitude === null || input.longitude === null)) {
      setError('Some approved rows are missing coordinates. Correct them before importing.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await saveImportedRealtors(inputs, mode)
      const message = `Import complete: ${inputs.length} record${inputs.length === 1 ? '' : 's'} ${mode === 'update' ? 'updated/added' : mode === 'replace' ? 'replaced' : 'added'}. ${counts.duplicates} duplicate(s), ${counts.invalid} invalid, ${counts.missingCoords + counts.geocodeFailures} missing coordinates.`
      setSummary(message)
      setStep('done')
      toast.success('Import complete.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save records.')
    } finally {
      setBusy(false)
    }
  }

  const handleDownloadRejected = () => {
    const rejected = review
      .filter((row) => row.decision !== 'ready')
      .map((row) => ({
        Row: row.candidate.rowNumber,
        Name: row.candidate.name,
        Phone: row.candidate.phone,
        Address: row.candidate.address,
        Latitude: row.latitude,
        Longitude: row.longitude,
        Reason: row.reason || row.decision,
      }))
    downloadTextFile('nearo-rejected-rows.csv', toCsv(rejected))
  }

  const reset = () => {
    setParsed(null)
    setReview([])
    setStep('upload')
    setError('')
    setSummary('')
    setConfirmReplace(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="eyebrow">Directory setup</p>
        <h1 className="mt-1 text-3xl">Import Excel</h1>
      </div>

      <ErrorBanner message={error} />
      {summary && <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{summary}</div>}

      <Card>
        <CardHeader>
          <CardTitle>1. Choose a file</CardTitle>
          <CardDescription>Supported: .xlsx, .xls, .csv. Files are parsed in your browser.</CardDescription>
        </CardHeader>
        <CardContent>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Choose file</Button>
            {parsed && <span className="flex items-center gap-2 text-sm text-muted-foreground"><FileSpreadsheet className="h-4 w-4" /> {parsed.rows.length} rows · sheet “{parsed.sheetName}”</span>}
            {parsed && <Button variant="link" size="sm" onClick={reset}>Start over</Button>}
          </div>
        </CardContent>
      </Card>

      {step === 'mapping' && parsed && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>2. Map columns</CardTitle>
              <CardDescription>Headings may differ. Confirm which column holds each field.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map(({ key, label, required }) => (
                <div key={key} className="space-y-2">
                  <Label>{label} {required && <span className="text-destructive">*</span>}</Label>
                  <Select value={mapping[key] ?? '__none__'} onValueChange={(value) => setMapping((current) => ({ ...current, [key]: value === '__none__' ? null : value }))}>
                    <SelectTrigger><SelectValue placeholder="Not mapped" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Not mapped</SelectItem>
                      {parsed.headers.map((header) => <SelectItem key={header} value={header}>{header}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Preview</CardTitle><CardDescription>First 5 rows.</CardDescription></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow>{parsed.headers.map((header) => <TableHead key={header}>{header}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {parsed.rows.slice(0, 5).map((row, index) => (
                    <TableRow key={index}>{parsed.headers.map((header) => <TableCell key={header} className="max-w-[200px] truncate">{row[header]}</TableCell>)}</TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>3. Review options</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 rounded border-input" checked={geocode} onChange={(e) => setGeocode(e.target.checked)} />
                Geocode addresses missing coordinates (Nominatim, sequential, max 1 request/second)
              </label>
              <p className="text-xs text-muted-foreground">Successful geocoding results are cached in the database and never requested twice. {OSM_ATTRIBUTION}</p>
              <div className="flex justify-end">
                <Button onClick={() => void handleReview()} disabled={busy || !mapping.name || !mapping.phone}>{busy ? 'Preparing…' : 'Review records'}</Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {step === 'review' && (
        <>
          <Card>
            <CardHeader><CardTitle>Import summary</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ['Total rows', counts.total],
                ['Ready', counts.ready],
                ['Duplicates', counts.duplicates],
                ['Invalid', counts.invalid],
                ['Geocoding failures', counts.geocodeFailures],
                ['Missing coordinates', counts.missingCoords],
              ].map(([label, value]) => (
                <div key={label as string} className="rounded-md border p-3">
                  <div className="text-2xl font-bold">{value}</div>
                  <div className="text-xs text-muted-foreground">{label}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Review records</CardTitle><CardDescription>Correct coordinates for any row that needs attention.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-2">
                  <Label>Import mode</Label>
                  <Select value={mode} onValueChange={(value) => setMode(value as ImportMode)}>
                    <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="add">Add new records</SelectItem>
                      <SelectItem value="update">Update by phone / external ID</SelectItem>
                      <SelectItem value="replace">Replace entire directory</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {mode === 'replace' && (
                  <Button variant="destructive" onClick={() => setReplaceDialog(true)}>
                    {confirmReplace ? 'Replacement confirmed' : 'Confirm replacement'}
                  </Button>
                )}
                <Button variant="outline" className="ml-auto" onClick={handleDownloadRejected}><Download className="h-4 w-4" /> Download rejected CSV</Button>
              </div>
              {mode === 'replace' && (
                <ErrorBanner message="Replace deletes every existing reelster before inserting the file. Existing data is not recoverable." />
              )}
              <Separator />
              <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Row</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Decision</TableHead>
                    <TableHead>Latitude</TableHead>
                    <TableHead>Longitude</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {review.map((row, index) => (
                    <TableRow key={row.candidate.rowNumber}>
                      <TableCell>{row.candidate.rowNumber}</TableCell>
                      <TableCell className="font-medium">{row.candidate.name || '—'}</TableCell>
                      <TableCell>{row.candidate.phone || '—'}</TableCell>
                      <TableCell>
                        <Badge variant={row.decision === 'ready' ? 'success' : row.decision === 'duplicate' ? 'warning' : 'destructive'}>
                          {row.decision === 'needs-coords' ? 'Needs coordinates' : row.decision}
                        </Badge>
                      </TableCell>
                      <TableCell><Input className="h-8 w-28" value={row.latitude} onChange={(e) => updateRow(index, 'latitude', e.target.value)} inputMode="decimal" /></TableCell>
                      <TableCell><Input className="h-8 w-28" value={row.longitude} onChange={(e) => updateRow(index, 'longitude', e.target.value)} inputMode="decimal" /></TableCell>
                      <TableCell className="max-w-[280px] text-xs text-muted-foreground">{row.reason || (row.decision === 'ready' ? 'OK' : '')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {review.map((row, index) => (
                  <div key={row.candidate.rowNumber} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold">{row.candidate.name || '—'}</div>
                        <div className="tabular text-xs text-muted-foreground">Row {row.candidate.rowNumber} · {row.candidate.phone || '—'}</div>
                      </div>
                      <Badge variant={row.decision === 'ready' ? 'success' : row.decision === 'duplicate' ? 'warning' : 'destructive'}>
                        {row.decision === 'needs-coords' ? 'Needs coordinates' : row.decision}
                      </Badge>
                    </div>
                    {row.reason && <p className="mt-2 text-xs text-muted-foreground">{row.reason}</p>}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Input className="h-9" value={row.latitude} onChange={(e) => updateRow(index, 'latitude', e.target.value)} placeholder="Latitude" inputMode="decimal" />
                      <Input className="h-9" value={row.longitude} onChange={(e) => updateRow(index, 'longitude', e.target.value)} placeholder="Longitude" inputMode="decimal" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => setStep('mapping')}>Back to mapping</Button>
                <Button className="w-full sm:w-auto" onClick={() => void handleImport()} disabled={busy || counts.ready === 0 || (mode === 'replace' && !confirmReplace)}>
                  {busy ? 'Saving…' : `Import ${counts.ready} record${counts.ready === 1 ? '' : 's'}`}
                </Button>
                <Button variant="destructive" onClick={() => setDeleteAll(true)}>
                  {deleteAll ? 'Delete confirmed' : 'Delete all reelsters'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <ConfirmDialog
            open={deleteAll}
            onOpenChange={(open) => { if (!open) setDeleteAll(false) }}
            title="Delete all reelsters?"
            description="This will permanently remove all reelster records from the directory. This cannot be undone."
            confirmLabel="Delete all"
            onConfirm={() => { removeAllRealtors(); setStep('upload'); setReview([]); setParsed(null); setError(''); setSummary('All reelsters deleted.'); toast.success('All reelsters deleted.') }}
          />

          <ConfirmDialog
            open={replaceDialog}
            onOpenChange={setReplaceDialog}
            title="Replace the entire directory?"
            description="All existing reelster records will be deleted before the imported records are saved. This cannot be undone."
            confirmLabel="I understand, replace"
            onConfirm={() => { setConfirmReplace(true); setReplaceDialog(false) }}
          />
        </>
      )}
    </div>
  )
}