import { describe, expect, it } from 'vitest'
import { haversineKm, rankNearbyRealtors } from './distance'
import type { Realtor } from '@/types'

function realtor(id: string, overrides: Partial<Realtor> = {}): Realtor {
  return {
    id,
    external_id: null,
    name: id,
    phone: id,
    address: null,
    latitude: 17.385,
    longitude: 78.4867,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('haversineKm', () => {
  it('returns zero for the same point', () => {
    expect(haversineKm(17.385, 78.4867, 17.385, 78.4867)).toBe(0)
  })

  it('is symmetric and approximately 111 km per degree of latitude', () => {
    const forward = haversineKm(0, 0, 1, 0)
    expect(forward).toBeCloseTo(111.195, 1)
    expect(haversineKm(1, 0, 0, 0)).toBeCloseTo(forward, 10)
  })

  it('uses the configured earth radius for longitude at the equator', () => {
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo(111.195, 1)
  })
})

describe('rankNearbyRealtors', () => {
  const center = { latitude: 17.385, longitude: 78.4867 }
  const realtors = [
    realtor('far', { latitude: 17.6, longitude: 78.9 }),
    realtor('near', { latitude: 17.39, longitude: 78.49 }),
    realtor('inactive', { latitude: 17.386, longitude: 78.487, is_active: false }),
    realtor('no-coords', { latitude: null, longitude: null }),
  ]

  it('sorts nearest first and excludes inactive or coordinate-less realtors', () => {
    const results = rankNearbyRealtors(center, realtors)
    expect(results.map((r) => r.id)).toEqual(['near', 'far'])
    expect(results[0].distanceKm).toBeLessThan(results[1].distanceKm)
  })

  it('includes realtors at any distance, without radius filtering', () => {
    const veryFar = realtor('very-far', { latitude: 28, longitude: 77 })
    expect(rankNearbyRealtors(center, [...realtors, veryFar]).map((r) => r.id)).toEqual(['near', 'far', 'very-far'])
  })

  it('applies saved statuses to the right realtor', () => {
    const results = rankNearbyRealtors(center, realtors, [
      {
        id: 's1',
        shoot_id: 'shoot',
        realtor_id: 'near',
        status: 'Busy',
        notes: 'call later',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ])
    expect(results.find((r) => r.id === 'near')?.status).toBe('Busy')
    expect(results.find((r) => r.id === 'far')?.status).toBe('Not Contacted')
  })
})
