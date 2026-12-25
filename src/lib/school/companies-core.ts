// Companies (149): pure checks, shared by the actions and the UI.

export interface CompanyInput { name: string; contactName?: string | null; contactEmail?: string | null; note?: string | null }
export interface CleanCompany { name: string; contact_name: string | null; contact_email: string | null; note: string | null }

const trim = (v: string | null | undefined, max: number) => {
  const t = (v ?? '').replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : null
}

/** Cleaned company fields, or an error the coordinator can act on. */
export function cleanCompany(input: CompanyInput): { ok: true; value: CleanCompany } | { ok: false; error: string } {
  const name = trim(input.name, 120)
  if (!name) return { ok: false, error: 'Enter the company name.' }
  const contactEmail = trim(input.contactEmail, 200)
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return { ok: false, error: 'The contact email looks wrong.' }
  const note = (input.note ?? '').trim().slice(0, 2000) || null
  return { ok: true, value: { name, contact_name: trim(input.contactName, 120), contact_email: contactEmail, note } }
}

/** The students list filter: 'all', 'none' (private clients) or a company id. */
export function matchesCompany(companyId: string | null, filter: string): boolean {
  if (filter === 'all') return true
  if (filter === 'none') return !companyId
  return companyId === filter
}

/** Who learns for which company (149): own company + groups that belong to one. */
export interface CompanyLinks {
  /** student id → their own company (one-to-one lessons for a company). */
  own: Map<string, string>
  /** student id → 133 status (to leave out «left»). */
  status: Map<string, string | null>
  groups: { id: string; companyId: string; memberIds: string[] }[]
}

/** A company's people: its groups, its individual students, everyone (no «left»). */
export function companyPeople(links: CompanyLinks, companyId: string) {
  const here = (id: string) => links.status.get(id) !== 'left'
  const groups = links.groups.filter(g => g.companyId === companyId)
  const inGroups = new Set(groups.flatMap(g => g.memberIds).filter(here))
  const individual = [...links.own].filter(([id, c]) => c === companyId && here(id)).map(([id]) => id)
  return { groupIds: groups.map(g => g.id), inGroups: [...inGroups], individual, all: [...new Set([...inGroups, ...individual])] }
}

/** The companies a student learns for: their own and their groups' companies. */
export function companiesOf(links: CompanyLinks, studentId: string): string[] {
  const out = new Set<string>()
  const own = links.own.get(studentId)
  if (own) out.add(own)
  for (const g of links.groups) if (g.memberIds.includes(studentId)) out.add(g.companyId)
  return [...out]
}

/** The filter for a list of companies (a student's, or a group's members'). */
export function matchesCompanies(companyIds: string[], filter: string): boolean {
  if (filter === 'all') return true
  if (filter === 'none') return companyIds.length === 0
  return companyIds.includes(filter)
}
