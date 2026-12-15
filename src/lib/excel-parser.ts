import type * as XLSXType from 'xlsx'
import type { ImportCandidate } from '@/types'
import { isValidLatitude, isValidLongitude, isValidPhone, normalizePhone, parseCoordinate } from './validation'

export const ACCEPTED_FILE_EXTENSIONS = ['.xlsx', '.xls', '.csv']

export type ImportField = 'name' | 'phone' | 'address' | 'latitude' | 'longitude' | 'externalId'
export type ColumnMapping = Record<ImportField, string | null>

export interface ParsedWorkbook {
  sheetName: string
  headers: string[]
  rows: Array<Record<string, string>>
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString()
  return String(value).trim()
}

export async function parseWorkbook(file: File): Promise<ParsedWorkbook> {
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!ACCEPTED_FILE_EXTENSIONS.includes(extension)) {
    throw new Error('Unsupported file type. Upload an .xlsx, .xls, or .csv file.')
  }

  const XLSX = await import('xlsx')
  let workbook: XLSXType.WorkBook
  try {
    if (extension === '.csv') {
      workbook = XLSX.read(await file.text(), { type: 'string' })
    } else {
      workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    }
  } catch {
    throw new Error('Could not read this file. Check that it is a valid spreadsheet.')
  }

  const sheetName = workbook.SheetNames[0]
  if (!sheetName) throw new Error('The file has no worksheets.')

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    defval: '',
    blankrows: false,
    raw: false,
  })
  if (matrix.length === 0) throw new Error('The worksheet is empty.')

  const headerRow = matrix[0] as unknown[]
  const headers = headerRow.map((value, index) => toText(value) || `Column ${index + 1}`)
  const rows = (matrix.slice(1) as unknown[][])
    .filter((row) => row.some((cell) => toText(cell) !== ''))
    .map((row) => {
      const record: Record<string, string> = {}
      headers.forEach((header, index) => {
        record[header] = toText(row[index])
      })
      return record
    })

  if (rows.length === 0) throw new Error('The worksheet has no data rows.')

  return { sheetName, headers, rows }
}

const KEYWORDS: Record<ImportField, string[]> = {
  name: ['name', 'realtor', 'agent', 'contact name', 'full name'],
  phone: ['phone', 'mobile', 'contact number', 'cell', 'tel', 'whatsapp'],
  address: ['address', 'location', 'area', 'locality', 'city', 'place', 'region'],
  latitude: ['latitude', 'lat'],
  longitude: ['longitude', 'lng', 'lon', 'long'],
  externalId: ['external id', 'externalid', 'ref id', 'reference', 'serial no', 'sr no'],
}

function score(header: string, keywords: string[]): number {
  const normalized = header.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  let best = 0
  for (const keyword of keywords) {
    if (normalized === keyword) best = Math.max(best, 3)
    else if (normalized.startsWith(keyword)) best = Math.max(best, 2)
    else if (normalized.includes(keyword)) best = Math.max(best, 1)
  }
  return best
}

export function guessColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {
    name: null,
    phone: null,
    address: null,
    latitude: null,
    longitude: null,
    externalId: null,
  }
  const used = new Set<string>()
  const fields: ImportField[] = ['phone', 'name', 'latitude', 'longitude', 'address', 'externalId']
  for (const field of fields) {
    let bestHeader: string | null = null
    let bestScore = 0
    for (const header of headers) {
      if (used.has(header)) continue
      const current = score(header, KEYWORDS[field])
      if (current > bestScore) {
        bestScore = current
        bestHeader = header
      }
    }
    if (bestHeader && bestScore > 0) {
      mapping[field] = bestHeader
      used.add(bestHeader)
    }
  }
  return mapping
}

function coordinatesFromText(text: string): { latitude: number; longitude: number } | null {
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /(?:^|[^\d])(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:[^\d]|$)/,
  ]
  for (const pattern of patterns) {
    const match = pattern.exec(text)
    if (!match) continue
    const latitude = Number(match[1])
    const longitude = Number(match[2])
    if (isValidLatitude(latitude) && isValidLongitude(longitude)) return { latitude, longitude }
  }
  return null
}

export function buildImportCandidates(
  rows: Array<Record<string, string>>,
  mapping: ColumnMapping,
): ImportCandidate[] {
  const value = (row: Record<string, string>, field: ImportField) => {
    const column = mapping[field]
    return column ? (row[column] ?? '').trim() : ''
  }

  const candidates = rows.map((row, index): ImportCandidate => {
    const name = value(row, 'name')
    const phone = value(row, 'phone')
    const address = value(row, 'address')
    const issues: string[] = []

    let latitude = parseCoordinate(value(row, 'latitude'))
    let longitude = parseCoordinate(value(row, 'longitude'))
    const typedOnlyOne = (latitude === null) !== (longitude === null)
    if (typedOnlyOne) issues.push('Only one coordinate was provided.')

    if (latitude === null || longitude === null) {
      const found = coordinatesFromText(`${address} ${value(row, 'externalId')}`)
      if (found) {
        latitude = found.latitude
        longitude = found.longitude
      }
    }

    if (!name) issues.push('Missing name.')
    if (!isValidPhone(phone)) issues.push('Missing or invalid phone number.')
    if (latitude !== null && !isValidLatitude(latitude)) issues.push('Invalid latitude.')
    if (longitude !== null && !isValidLongitude(longitude)) issues.push('Invalid longitude.')

    return {
      rowNumber: index + 2,
      externalId: value(row, 'externalId') || null,
      name,
      phone,
      address,
      latitude,
      longitude,
      issues,
    }
  })

  const seen = new Set<string>()
  for (const candidate of candidates) {
    const key = normalizePhone(candidate.phone)
    if (!key) continue
    if (seen.has(key)) candidate.issues.push('Duplicate phone number in file.')
    else seen.add(key)
  }

  return candidates
}
