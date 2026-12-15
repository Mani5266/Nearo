import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LocateFixed, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorBanner } from '@/components/ErrorBanner'
import { parseGoogleMapsUrl } from '@/lib/maps-url-parser'
import { geocodeAddress } from '@/lib/geocoding'
import { isValidLatitude, isValidLongitude, parseCoordinate } from '@/lib/validation'
import { OSM_ATTRIBUTION } from '@/lib/supabase'
import { createShoot } from '@/services/shootService'

export default function NewShoot() {
  const navigate = useNavigate()
  const [url, setUrl] = useState('')
  const [latitude, setLatitude] = useState('')
  const [clientName, setClientName] = useState('')
  const [longitude, setLongitude] = useState('')
  const [showManual, setShowManual] = useState(false)
  const [address, setAddress] = useState('')
  const [addressError, setAddressError] = useState('')
  const [geocoding, setGeocoding] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const pendingLat = parseCoordinate(latitude)
  const pendingLng = parseCoordinate(longitude)
  const coordsReady = isValidLatitude(pendingLat) && isValidLongitude(pendingLng)

  const handleExtract = () => {
    const result = parseGoogleMapsUrl(url)
    if (result.ok) {
      setLatitude(String(result.latitude))
      setLongitude(String(result.longitude))
      setMessage(`Coordinates: ${result.latitude}, ${result.longitude}`)
      setShowManual(false)
      setError('')
      return true
    }
    setMessage(result.message)
    setShowManual(true)
    return false
  }

  const handleGeocode = async () => {
    if (!address.trim()) {
      setAddressError('Enter a place name or address.')
      return
    }
    setGeocoding(true)
    setAddressError('')
    const outcome = await geocodeAddress(address)
    setGeocoding(false)
    if (outcome.ok) {
      setLatitude(String(outcome.result.latitude))
      setLongitude(String(outcome.result.longitude))
      setMessage(`Found: ${outcome.result.displayName}`)
      setError('')
    } else {
      setAddressError(outcome.error)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    let latitudeValue = pendingLat
    let longitudeValue = pendingLng

    if (!coordsReady) {
      const result = parseGoogleMapsUrl(url)
      if (result.ok) {
        latitudeValue = result.latitude
        longitudeValue = result.longitude
        setLatitude(String(result.latitude))
        setLongitude(String(result.longitude))
      } else {
        setMessage(result.message)
        setShowManual(true)
        setError('Provide the expanded Google Maps link or enter coordinates manually.')
        return
      }
    }

    setSubmitting(true)
    setError('')
    try {
      const shoot = await createShoot({
        client_name: clientName || null,
        latitude: latitudeValue as number,
        longitude: longitudeValue as number,
      })
      toast.success('Shoot created. Nearest reelsters are ready.')
      navigate(`/shoots/${shoot.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the shoot.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2"><Link to="/"><ArrowLeft className="h-4 w-4" /> Dashboard</Link></Button>
        <p className="eyebrow">New assignment</p>
        <h1 className="mt-1 text-3xl">New Shoot</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Client location</CardTitle>
          <CardDescription>Paste an expanded Google Maps link, or use the address fallback.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <ErrorBanner message={error} />

            <div className="space-y-2">
              <Label htmlFor="maps-url">Google Maps location link</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="maps-url"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value)
                    setLatitude('')
                    setLongitude('')
                    setMessage('')
                    setError('')
                  }}
                  placeholder="https://www.google.com/maps/@17.3850,78.4867,17z"
                />
                <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={handleExtract}><LocateFixed className="h-4 w-4" /> Extract</Button>
              </div>
              {message && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="place">Area / place name</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input id="place" value={address} onChange={(e) => { setAddress(e.target.value); setAddressError('') }} placeholder="e.g. Madhapur, Hyderabad" />
                <Button type="button" variant="secondary" className="w-full sm:w-auto" disabled={geocoding} onClick={() => void handleGeocode()}>
                  {geocoding ? 'Searching…' : 'Find'}
                </Button>
              </div>
              {addressError && <p className="text-xs text-destructive">{addressError}</p>}
              <div className="space-y-2">
                <Label htmlFor="client-name">Client name</Label>
                <Input id="client-name" value={clientName} onChange={(e) => { setClientName(e.target.value); setAddressError('') }} placeholder="e.g. Acme Properties" />
              </div>
              <p className="text-xs text-muted-foreground">Type an area name to locate it via OpenStreetMap. {OSM_ATTRIBUTION}</p>
            </div>

            {showManual && (
              <div className="grid gap-4 rounded-md border bg-muted/40 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="latitude">Latitude</Label>
                    <Input id="latitude" value={latitude} onChange={(e) => { setLatitude(e.target.value); setError('') }} placeholder="17.3850" inputMode="decimal" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="longitude">Longitude</Label>
                    <Input id="longitude" value={longitude} onChange={(e) => { setLongitude(e.target.value); setError('') }} placeholder="78.4867" inputMode="decimal" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Short links cannot be read here. Use coordinates from “What’s here?”, or copy the expanded URL from a mobile browser.
                </p>
              </div>
            )}

            <p className="text-xs text-muted-foreground">All active reelsters are listed nearest first. Distances are approximate straight-line distances, not driving distances.</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="w-full sm:w-auto" asChild><Link to="/">Cancel</Link></Button>
              <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>{submitting ? 'Saving…' : <><Search className="h-4 w-4" /> Find nearest reelsters</>}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
