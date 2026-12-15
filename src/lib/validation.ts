export function isValidLatitude(value: number | null | undefined): boolean {
  return value !== null && value !== undefined && Number.isFinite(value) && value >= -90 && value <= 90
}

export function isValidLongitude(value: number | null | undefined): boolean {
  return value !== null && value !== undefined && Number.isFinite(value) && value >= -180 && value <= 180
}

export function parseCoordinate(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(String(value).trim())
  return Number.isFinite(parsed) ? parsed : null
}

export function normalizePhone(value: string): string {
  return value.replace(/[^\d]/g, '')
}

export function isValidPhone(value: string): boolean {
  const digits = normalizePhone(value)
  return digits.length >= 7 && digits.length <= 15
}

export function hasValidCoordinates(latitude: number | null, longitude: number | null): boolean {
  return (
    latitude !== null &&
    longitude !== null &&
    isValidLatitude(latitude) &&
    isValidLongitude(longitude)
  )
}
