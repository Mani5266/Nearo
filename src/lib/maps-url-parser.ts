import { isValidLatitude, isValidLongitude } from './validation'

const SHORT_URL_MESSAGE =
  'Unable to read coordinates from this shortened link. Open the link in Google Maps, copy the expanded location URL, or enter latitude and longitude manually.'

export type ParseLocationResult =
  | { ok: true; latitude: number; longitude: number; source: 'url' }
  | {
      ok: false
      reason: 'empty' | 'invalid-url' | 'short-link' | 'no-coordinates' | 'invalid-coordinates'
      message: string
    }

const PAIR = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/
const RAW_PAIR = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/
const QUERY_KEYS = ['q', 'query', 'll', 'destination', 'origin', 'center', 'coordinate', 'coords', 'latlng', 'pos', 'mapx']

function toCoords(raw: string): { latitude: number; longitude: number } | null {
  const match = PAIR.exec(raw)
  if (!match) return null
  return { latitude: Number(match[1]), longitude: Number(match[2]) }
}

function validCoords(
  candidate: { latitude: number; longitude: number } | null,
): candidate is { latitude: number; longitude: number } {
  return (
    candidate !== null &&
    isValidLatitude(candidate.latitude) &&
    isValidLongitude(candidate.longitude)
  )
}

export function parseGoogleMapsUrl(input: string): ParseLocationResult {
  const value = (input ?? '').trim()
  if (!value) {
    return {
      ok: false,
      reason: 'empty',
      message: 'Paste a Google Maps link or enter latitude and longitude manually.',
    }
  }

  const rawMatch = RAW_PAIR.exec(value)
  if (rawMatch) {
    const candidate = { latitude: Number(rawMatch[1]), longitude: Number(rawMatch[2]) }
    return validCoords(candidate)
      ? { ok: true, ...candidate, source: 'url' }
      : {
          ok: false,
          reason: 'invalid-coordinates',
          message: 'Invalid latitude or longitude. Latitude must be -90 to 90 and longitude -180 to 180.',
        }
  }

  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
  } catch {
    return {
      ok: false,
      reason: 'invalid-url',
      message: 'That does not look like a valid link. Paste a Google Maps link or enter coordinates manually.',
    }
  }

  if (url.hostname.endsWith('goo.gl')) {
    return { ok: false, reason: 'short-link', message: SHORT_URL_MESSAGE }
  }

  const decodedPath = decodeSafely(url.pathname)
  const decodedHash = decodeSafely(url.hash)

  const explicitPatterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  ]
  let sawInvalidExplicit = false
  for (const pattern of explicitPatterns) {
    const match = pattern.exec(decodedPath + decodedHash)
    if (match) {
      const candidate = { latitude: Number(match[1]), longitude: Number(match[2]) }
      if (validCoords(candidate)) return { ok: true, ...candidate, source: 'url' }
      sawInvalidExplicit = true
    }
  }

  for (const key of QUERY_KEYS) {
    const raw = url.searchParams.get(key)
    if (!raw) continue
    const cleaned = decodeSafely(raw).replace(/^(place|loc):/i, '')
    const candidate = toCoords(cleaned)
    if (validCoords(candidate)) return { ok: true, ...candidate, source: 'url' }
  }

  const pathPair = /\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?=\/|,|$)/.exec(decodedPath)
  if (pathPair) {
    const candidate = { latitude: Number(pathPair[1]), longitude: Number(pathPair[2]) }
    if (validCoords(candidate)) return { ok: true, ...candidate, source: 'url' }
  }

  if (sawInvalidExplicit) {
    return {
      ok: false,
      reason: 'invalid-coordinates',
      message: 'Invalid latitude or longitude in the link. Check the URL or enter coordinates manually.',
    }
  }

  return {
    ok: false,
    reason: 'no-coordinates',
    message: 'No coordinates found in this link. Open the location in Google Maps, copy the expanded URL, or enter latitude and longitude manually.',
  }
}

function decodeSafely(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
