import { haversineKm } from './distance'
import { isValidLatitude, isValidLongitude } from './validation'
import { sleep } from './utils'

export interface GeocodeResult {
  latitude: number
  longitude: number
  displayName: string
}

export type GeocodeOutcome =
  | { ok: true; result: GeocodeResult }
  | { ok: false; error: string }

interface NominatimItem {
  lat: string
  lon: string
  display_name: string
  importance?: number
}

const DEFAULT_ENDPOINT = 'https://nominatim.openstreetmap.org/search'
const MIN_INTERVAL_MS = 1100

let lastRequestAt = 0
let queue: Promise<void> = Promise.resolve()

function withRateLimit<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(async () => {
    const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt)
    if (wait > 0) await sleep(wait)
    lastRequestAt = Date.now()
    return task()
  })
  queue = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

export function geocodeCacheKey(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase()
}

export async function geocodeAddress(
  query: string,
  endpoint: string = import.meta.env.VITE_GEOCODER_URL || DEFAULT_ENDPOINT,
): Promise<GeocodeOutcome> {
  const cleanQuery = query.trim()
  if (!cleanQuery) return { ok: false, error: 'Address is empty.' }

  return withRateLimit(async () => {
    try {
      const url = new URL(endpoint)
      url.searchParams.set('q', cleanQuery)
      url.searchParams.set('format', 'jsonv2')
      url.searchParams.set('limit', '3')
      url.searchParams.set('addressdetails', '0')
      const email = import.meta.env.VITE_GEOCODER_EMAIL
      if (email) url.searchParams.set('email', email)

      const response = await fetch(url.toString(), {
        headers: { Accept: 'application/json', 'Accept-Language': 'en' },
      })
      if (!response.ok) {
        return {
          ok: false,
          error: `Geocoding service is unavailable (HTTP ${response.status}). Enter coordinates manually instead.`,
        }
      }

      const data = (await response.json()) as NominatimItem[]
      if (!Array.isArray(data) || data.length === 0) {
        return { ok: false, error: 'Address not found. Enter or correct the coordinates manually.' }
      }

      const first = data[0]
      const latitude = Number(first.lat)
      const longitude = Number(first.lon)
      if (!isValidLatitude(latitude) || !isValidLongitude(longitude)) {
        return { ok: false, error: 'Geocoding returned invalid coordinates. Enter them manually.' }
      }

      const second = data[1]
      if (second) {
        const secondDistance = haversineKm(latitude, longitude, Number(second.lat), Number(second.lon))
        if (Number.isFinite(secondDistance) && secondDistance > 2) {
          return {
            ok: false,
            error: 'Address is ambiguous. Enter or correct the coordinates manually.',
          }
        }
      }

      return {
        ok: true,
        result: {
          latitude,
          longitude,
          displayName: first.display_name || cleanQuery,
        },
      }
    } catch {
      return {
        ok: false,
        error: 'Geocoding service could not be reached. Enter coordinates manually instead.',
      }
    }
  })
}
