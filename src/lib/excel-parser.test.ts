import { describe, expect, it } from 'vitest'
import { buildImportCandidates, guessColumnMapping, parseWorkbook } from './excel-parser'

const headers = ['Realtor Name', 'Contact Number', 'Area / Address', 'Lat', 'Long', 'Ref ID']

describe('guessColumnMapping', () => {
  it('maps differently named headings to the right fields', () => {
    const mapping = guessColumnMapping(headers)
    expect(mapping).toMatchObject({
      name: 'Realtor Name',
      phone: 'Contact Number',
      address: 'Area / Address',
      latitude: 'Lat',
      longitude: 'Long',
      externalId: 'Ref ID',
    })
  })

  it('leaves missing fields unmapped', () => {
    const mapping = guessColumnMapping(['Name', 'Phone'])
    expect(mapping.name).toBe('Name')
    expect(mapping.phone).toBe('Phone')
    expect(mapping.address).toBeNull()
  })
})

describe('buildImportCandidates', () => {
  const mapping = guessColumnMapping(headers)

  it('reads coordinates directly from columns', () => {
    const [candidate] = buildImportCandidates([{
      'Realtor Name': 'Realtor A',
      'Contact Number': '9876543210',
      'Area / Address': 'Madhapur',
      Lat: '17.448',
      Long: '78.3908',
      'Ref ID': 'A1',
    }], mapping)
    expect(candidate).toMatchObject({ name: 'Realtor A', latitude: 17.448, longitude: 78.3908, externalId: 'A1' })
    expect(candidate.issues).toEqual([])
  })

  it('extracts coordinates from an address containing a maps link', () => {
    const [candidate] = buildImportCandidates([{
      'Realtor Name': 'Realtor B',
      'Contact Number': '9876543211',
      'Area / Address': 'https://www.google.com/maps/@17.39,78.49,17z',
      Lat: '',
      Long: '',
      'Ref ID': '',
    }], mapping)
    expect(candidate.latitude).toBe(17.39)
    expect(candidate.longitude).toBe(78.49)
  })

  it('flags duplicate phones, missing phone, and invalid latitude', () => {
    const rows = [
      { 'Realtor Name': 'A', 'Contact Number': '9876543210', 'Area / Address': '', Lat: '17', Long: '78', 'Ref ID': '' },
      { 'Realtor Name': 'A again', 'Contact Number': '98765-43210', 'Area / Address': '', Lat: '17', Long: '78', 'Ref ID': '' },
      { 'Realtor Name': 'B', 'Contact Number': '', 'Area / Address': '', Lat: '999', Long: '78', 'Ref ID': '' },
    ]
    const candidates = buildImportCandidates(rows, mapping)
    expect(candidates[1].issues).toContain('Duplicate phone number in file.')
    expect(candidates[2].issues).toContain('Missing or invalid phone number.')
    expect(candidates[2].issues).toContain('Invalid latitude.')
  })

  it('flags a coordinate pair with only one value', () => {
    const [candidate] = buildImportCandidates([{
      'Realtor Name': 'C', 'Contact Number': '9876543212', 'Area / Address': '', Lat: '17', Long: '', 'Ref ID': '',
    }], mapping)
    expect(candidate.issues).toContain('Only one coordinate was provided.')
  })
})

describe('parseWorkbook', () => {
  it('parses a CSV file with a header row and skips blank rows', async () => {
    const csv = 'Name,Phone,Address\nRealtor A,9876543210,Madhapur\n\nRealtor B,9876543211,Gachibowli\n'
    const file = new File([csv], 'realtors.csv', { type: 'text/csv' })
    const result = await parseWorkbook(file)
    expect(result.headers).toEqual(['Name', 'Phone', 'Address'])
    expect(result.rows).toHaveLength(2)
    expect(result.rows[0]).toEqual({ Name: 'Realtor A', Phone: '9876543210', Address: 'Madhapur' })
  })

  it('rejects unsupported file types', async () => {
    await expect(parseWorkbook(new File(['x'], 'notes.txt'))).rejects.toThrow('Unsupported file type')
  })
})
