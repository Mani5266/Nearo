export type AvailabilityStatus =
  | 'Not Contacted'
  | 'Available'
  | 'Busy'
  | 'Unavailable'
  | 'No Response'

export const AVAILABILITY_STATUSES: AvailabilityStatus[] = [
  'Not Contacted',
  'Available',
  'Busy',
  'Unavailable',
  'No Response',
]

export interface Realtor {
  id: string
  external_id: string | null
  name: string
  phone: string
  address: string | null
  latitude: number | null
  longitude: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type RealtorInput = Pick<
  Realtor,
  'name' | 'phone' | 'address' | 'latitude' | 'longitude' | 'is_active' | 'external_id'
>

export interface Shoot {
  id: string
  latitude: number
  longitude: number
  client_name: string | null
  created_at: string
}

export interface ShootInput {
  latitude: number
  longitude: number
  client_name: string | null
}

export interface ShootRealtorStatus {
  id: string
  shoot_id: string
  realtor_id: string
  status: AvailabilityStatus
  notes: string | null
  updated_at: string
}

export interface GeocodeCacheEntry {
  query: string
  latitude: number
  longitude: number
  display_name: string
  created_at: string
}

export interface NearbyRealtor extends Realtor {
  distanceKm: number
  status: AvailabilityStatus
  notes: string
  statusId: string | null
}

export interface ImportCandidate {
  rowNumber: number
  externalId: string | null
  name: string
  phone: string
  address: string
  latitude: number | null
  longitude: number | null
  issues: string[]
}
