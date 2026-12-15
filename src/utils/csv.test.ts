import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'

describe('toCsv', () => {
  it('quotes commas, quotes, and newlines', () => {
    const csv = toCsv([
      { Name: 'Realtor, A', Notes: 'Said "call back"\ntomorrow' },
      { Name: 'B', Notes: '' },
    ])
    expect(csv).toContain('"Realtor, A"')
    expect(csv).toContain('"Said ""call back""\ntomorrow"')
    expect(csv.split('\r\n')).toHaveLength(3)
  })

  it('returns an empty string for no rows', () => {
    expect(toCsv([])).toBe('')
  })
})
