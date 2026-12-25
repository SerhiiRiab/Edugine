import { describe, expect, it } from 'vitest'
import { cleanCompany, matchesCompany } from './companies-core'

describe('companies', () => {
  it('cleans the fields', () => {
    expect(cleanCompany({ name: '  ' })).toEqual({ ok: false, error: 'Enter the company name.' })
    expect(cleanCompany({ name: ' Nova  Poshta ', contactEmail: 'hr@np.ua', note: ' ' }))
      .toEqual({ ok: true, value: { name: 'Nova Poshta', contact_name: null, contact_email: 'hr@np.ua', note: null } })
    expect(cleanCompany({ name: 'X', contactEmail: 'nope' }).ok).toBe(false)
  })
  it('filters students', () => {
    expect(matchesCompany(null, 'all')).toBe(true)
    expect(matchesCompany(null, 'none')).toBe(true)
    expect(matchesCompany('a', 'none')).toBe(false)
    expect(matchesCompany('a', 'a')).toBe(true)
    expect(matchesCompany('a', 'b')).toBe(false)
  })
})
