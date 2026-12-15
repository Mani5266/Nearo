import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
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
  const [latitude, setLatitude] = useState('0')
  const [clientName, setClientName] = useState('')
  const [longitude, setLongitude] = useState('0')
  const [showManual, setShowManual] = useState(false)
  const [address, setAddress] = useState('')
  const [addressError, setAddressError] = useState('')
  const [geocoding, setGeocoding] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resolving, setResolving] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [savedLink, setSavedLink] = useState('')

  const pendingLat = parseCoordinate(latitude)
  const pendingLng = parseCoordinate(longitude)
  const coordsReady = isValidLatitude(pendingLat) && isValidLongitude(pendingLng)

  // A5: Auto-resolve on paste via /api/resolve-maps-link
  useEffect(() => {
    if (!url.trim()) {
      setResolving(false)
      setSessionExpired(false)
      setSavedLink('')
      return
    }
    ;(async () => {
      setResolving(true)
      setError('')
      setMessage('')
      setSavedLink('')

      try {
        // Get session token from Supabase
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const sessionResp = await fetch(`${supabaseUrl}/auth/getSession`, {
          credentials: 'include',
          headers: { Accept: 'application/json' },
        })
        if (!sessionResp.ok) {
          setSessionExpired(true)
          setResolving(false)
          return
        }
        const sessionData = await sessionResp.json()
        const token = sessionData.session?.access_token || ''

        if (!token) {
          setSessionExpired(true)
          setResolving(false)
          return
        }

        const resolveResp = await fetch('/api/resolve-maps-link', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ url }),
        })

        if (!resolveResp.ok) {
          const err = await resolveResp.json()
          if (err.error === 'AUTH_REQUIRED' || err.error === '401') {
            setSessionExpired(true)
          } else if (err.error === 'UNSUPPORTED_LINK') {
            setMessage(`Couldn't read that link. ${err.message}`)
            setShowManual(true)
          } else if (err.error === 'NO_COORDINATES') {
            setMessage(`Couldn't read coordinates from that link. ${err.message}`)
            setShowManual(true)
          } else {
            setMessage(`Couldn't read that link. ${err.message}`)
            setShowManual(true)
          }
        } else {
          const data = await resolveResp.json()
          setLatitude(String(data.lat))
          setLongitude(String(data.lng))
          setSavedLink(data.resolvedUrl || '')
          setMessage(`Resolved: ${data.lat}, ${data.lng}`)
          setResolving(false)
        }
      } catch (err: any) {
        console.error('Resolve paste error:', err)
        if (sessionExpired) {
          setMessage('Session expired, sign in again.')
        } else {
          setMessage("Couldn't read that link. Check it opens in Google Maps, or enter coordinates manually.")
        }
        setShowManual(true)
      } finally {
        setResolving(false)
      }
    })()
  }, [url])

  // Manual Extract button click
  const handleExtract = () => {
    const result = parseGoogleMapsUrl(url)
    if (result.ok) {
      setLatitude(String(result.latitude))
      setLongitude(String(result.longitude))
      setMessage(`Coordinates: ${result.latitude}, ${result.longitude}`)
      setShowManual(false)
      setError('')
      setSavedLink(url)
      return true
    }
    setMessage(result.message)
    setShowManual(true)
    return false
  }

  // Geocode fallback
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

  // Submit handler
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    let latitudeValue = pendingLat
    let longitudeValue = pendingLng

    if (!coordsReady) {
      if (savedLink) {
        const parsed = parseCoordinate(savedLink)
        if (parsed !== null && parsed !== undefined) {
          latitudeValue = parsed
          longitudeValue = parsed
        }
      } else {
        const result = parseGoogleMapsUrl(url)
        if (result.ok) {
          latitudeValue = result.latitude
          longitudeValue = result.longitude
          setSavedLink(url)
        } else {
          setMessage(result.message)
          setShowManual(true)
          setError('Provide the expanded Google Maps link or enter coordinates manually.')
          return
        }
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

  // Helper text — exactly as specified, no "paste expanded link" instruction
  const helperText = 'Paste the client\'s Google Maps link (short links work), or enter coordinates manually.'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
          <Link to="/"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
        </Button>
        <p className="eyebrow">New assignment</p>
        <h1 className="mt-1 text-3xl">New Shoot</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Client location</CardTitle>
          <CardDescription>Paste the client's Google Maps link (short links work), or enter coordinates manually.</CardDescription>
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
                    setResolving(false)
                    setSessionExpired(false)
                    setSavedLink('')
                  }}
                  placeholder="https://www.google.com/maps/@17.3850,78.4867,17z"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={handleExtract}
                  disabled={resolving || sessionExpired}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M13 2L8 11h8l-5 9" />
                    <path d="M13 2L8 11h8l-5 9" />
                  </svg> Extract
                </Button>
              </div>
              {resolving && <p className="text-xs text-muted-foreground">Resolving location…</p>}
              {sessionExpired && (
                <p className="text-xs text-destructive">Session expired, sign in again.</p>
              )}
              {message && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="place">Area / place name</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="place"
                  value={address}
                  onChange={(e) => { setAddress(e.target.value); setAddressError('') }}
                  placeholder="e.g. Madhapur, Hyderabad"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  disabled={geocoding}
                  onClick={() => void handleGeocode()}
                >
                  {geocoding ? 'Searching…' : 'Find'}
                </Button>
              </div>
              {addressError && <p className="text-xs text-destructive">{addressError}</p>}
              <div className="space-y-2">
                <Label htmlFor="client-name">Client name</Label>
                <Input
                  id="client-name"
                  value={clientName}
                  onChange={(e) => { setClientName(e.target.value); setAddressError('') }}
                  placeholder="e.g. Acme Properties"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Type an area name to locate it via OpenStreetMap. {OSM_ATTRIBUTION}
              </p>
            </div>

            <p className="text-xs text-muted-foreground">{helperText}</p>

            {showManual && (
              <div className="grid gap-4 rounded-md border bg-muted/40 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="latitude">Latitude</Label>
                    <Input
                      id="latitude"
                      value={latitude}
                      onChange={(e) => { setLatitude(e.target.value); setError('') }}
                      placeholder="17.3850"
                      inputMode="decimal"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="longitude">Longitude</Label>
                    <Input
                      id="longitude"
                      value={longitude}
                      onChange={(e) => { setLongitude(e.target.value); setError('') }}
                      placeholder="78.4867"
                      inputMode="decimal"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Short links cannot be read here. Use coordinates from "What's here?", or copy the expanded URL from a mobile browser.
                  </p>
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              All active reelsters are listed nearest first. Distances are approximate straight-line distances, not driving distances.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => navigate('/')}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={submitting || resolving || sessionExpired}
              >
                {submitting ? 'Saving…' : resolving ? 'Resolving…' : 'Find nearest reelsters'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}