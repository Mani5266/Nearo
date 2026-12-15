import type { NearbyRealtor, Realtor, AvailabilityStatus, ShootRealtorStatus } from '@/types'
import { hasValidCoordinates } from './validation'

const EARTH_RADIUS_KM = 6371

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1)
  const dLon = toRadians(lon2 - lon1)
  const phi1 = toRadians(lat1)
  const phi2 = toRadians(lat2)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_KM * c
}

/** All active realtors with coordinates, sorted nearest first. */
export function rankNearbyRealtors(
  center: { latitude: number; longitude: number },
  realtors: Realtor[],
  statuses: ShootRealtorStatus[] = [],
): NearbyRealtor[] {
  const statusByRealtor = new Map<string, ShootRealtorStatus>()
  for (const status of statuses) statusByRealtor.set(status.realtor_id, status)

  return realtors
    .filter((realtor) => realtor.is_active && hasValidCoordinates(realtor.latitude, realtor.longitude))
    .map((realtor) => {
      const status = statusByRealtor.get(realtor.id)
      return {
        ...realtor,
        distanceKm: haversineKm(
          center.latitude,
          center.longitude,
          realtor.latitude as number,
          realtor.longitude as number,
        ),
        status: (status?.status ?? 'Not Contacted') as AvailabilityStatus,
        notes: status?.notes ?? '',
        statusId: status?.id ?? null,
      }
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
}
