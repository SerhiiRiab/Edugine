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
