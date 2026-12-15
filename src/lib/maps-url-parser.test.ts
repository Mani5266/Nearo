import { describe, expect, it } from 'vitest'
import { parseGoogleMapsUrl } from './maps-url-parser'

describe('parseGoogleMapsUrl', () => {
  it('extracts @latitude,longitude from a map view URL', () => {
    const result = parseGoogleMapsUrl('https://www.google.com/maps/@17.3850,78.4867,17z')
    expect(result).toMatchObject({ ok: true, latitude: 17.385, longitude: 78.4867 })
  })

  it('extracts !3d latitude !4d longitude from a place URL', () => {
    const result = parseGoogleMapsUrl(
      'https://www.google.com/maps/place/Example/@17.385,78.4867,17z/data=!3m1!4b1!4m6!3d17.385!4d78.4867',
    )
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.longitude).toBe(78.4867)
  })

  it('extracts coordinates from query parameters', () => {
    expect(parseGoogleMapsUrl('https://www.google.com/maps?q=17.385,78.4867')).toMatchObject({
      ok: true, latitude: 17.385, longitude: 78.4867,
    })
    expect(parseGoogleMapsUrl('https://www.google.com/maps/dir/?api=1&destination=17.385%2C78.4867')).toMatchObject({
      ok: true, latitude: 17.385, longitude: 78.4867,
    })
  })

  it('handles negative coordinates and a plain coordinate pair', () => {
    expect(parseGoogleMapsUrl('-33.8688, 151.2093')).toMatchObject({
      ok: true, latitude: -33.8688, longitude: 151.2093,
    })
  })

  it('returns the required message for shortened links', () => {
    const result = parseGoogleMapsUrl('https://maps.app.goo.gl/AbCdEf')
    expect(result).toMatchObject({ ok: false, reason: 'short-link' })
    if (!result.ok) {
      expect(result.message).toBe(
        'Unable to read coordinates from this shortened link. Open the link in Google Maps, copy the expanded location URL, or enter latitude and longitude manually.',
      )
    }
  })

  it('rejects out-of-range coordinates', () => {
    expect(parseGoogleMapsUrl('https://www.google.com/maps/@95.0,78.4867,17z')).toMatchObject({
      ok: false, reason: 'invalid-coordinates',
    })
    expect(parseGoogleMapsUrl('17.385,200')).toMatchObject({ ok: false, reason: 'invalid-coordinates' })
  })

  it('reports links without coordinates and empty input', () => {
    expect(parseGoogleMapsUrl('https://www.google.com/maps')).toMatchObject({ ok: false, reason: 'no-coordinates' })
    expect(parseGoogleMapsUrl('  ')).toMatchObject({ ok: false, reason: 'empty' })
  })
})
