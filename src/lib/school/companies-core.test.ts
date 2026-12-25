import { describe, expect, it } from 'vitest'
import { cleanCompany, companiesOf, companyPeople, matchesCompanies, matchesCompany, type CompanyLinks } from './companies-core'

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

describe('company people', () => {
  const links: CompanyLinks = {
    own: new Map([['ann', 'np'], ['bob', 'ks'], ['gone', 'np']]),
    status: new Map([['gone', 'left']]),
    groups: [{ id: 'g1', companyId: 'np', memberIds: ['ann', 'cat', 'gone'] }, { id: 'g2', companyId: 'ks', memberIds: ['dan'] }],
  }
  it('joins group members and individual students, without «left»', () => {
    expect(companyPeople(links, 'np')).toEqual({ groupIds: ['g1'], inGroups: ['ann', 'cat'], individual: ['ann'], all: ['ann', 'cat'] })
  })
  it('lists a student\'s companies', () => {
    expect(companiesOf(links, 'cat')).toEqual(['np'])
    expect(companiesOf(links, 'bob')).toEqual(['ks'])
    expect(companiesOf(links, 'eve')).toEqual([])
    expect(matchesCompanies(['np'], 'np')).toBe(true)
    expect(matchesCompanies([], 'none')).toBe(true)
    expect(matchesCompanies(['np'], 'none')).toBe(false)
  })
})
