import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { all } from '@/lib/map/report'
import { loadAllGroups, type StudentGroup } from '@/lib/student-groups/server'
import { companyPeople, type CompanyLinks } from './companies-core'

export interface CompanyRow {
  id: string
  name: string
  contactName: string | null
  contactEmail: string | null
  note: string | null
  groups: number
  individual: number
  /** Everyone who learns for it (group members + individual), «left» excluded. */
  students: number
}

/** student id → their own company (profiles.company_id) and status; empty before 149. */
async function loadOwnCompanies(): Promise<Map<string, { companyId: string | null; status: string | null }>> {
  const admin = createAdminClient()
  try {
    const rows = await all<{ id: string; company_id: string | null; student_status: string | null }>((f, t) =>
      admin.from('profiles').select('id, company_id, student_status').eq('role', 'student').range(f, t))
    return new Map(rows.map(r => [r.id, { companyId: r.company_id, status: r.student_status }]))
  } catch {
    return new Map()
  }
}

/** Who learns for which company: own company + company groups. */
export async function loadCompanyLinks(groups?: StudentGroup[]): Promise<CompanyLinks> {
  const [own, gs] = await Promise.all([loadOwnCompanies(), groups ? Promise.resolve(groups) : loadAllGroups()])
  return {
    own: new Map([...own].filter(([, v]) => v.companyId).map(([id, v]) => [id, v.companyId as string])),
    status: new Map([...own].map(([id, v]) => [id, v.status])),
    groups: gs.filter(g => g.companyId).map(g => ({ id: g.id, companyId: g.companyId as string, memberIds: g.members.map(m => m.id) })),
  }
}

/** Every company with its counts; null before 149. Caller checks the role. */
export async function loadCompanies(): Promise<CompanyRow[] | null> {
  const { data, error } = await createAdminClient().from('companies').select('id, name, contact_name, contact_email, note').order('name')
  if (error) return null
  const links = await loadCompanyLinks()
  return (data ?? []).map(c => {
    const p = companyPeople(links, c.id as string)
    return {
      id: c.id as string,
      name: c.name as string,
      contactName: (c.contact_name as string | null) ?? null,
      contactEmail: (c.contact_email as string | null) ?? null,
      note: (c.note as string | null) ?? null,
      groups: p.groupIds.length,
      individual: p.individual.length,
      students: p.all.length,
    }
  })
}

/** One company's card; null when missing / before 149. */
export async function loadCompany(id: string) {
  const { data, error } = await createAdminClient().from('companies').select('id, name, contact_name, contact_email, note').eq('id', id).maybeSingle()
  if (error || !data) return null
  return { id: data.id as string, name: data.name as string, contactName: (data.contact_name as string | null) ?? null, contactEmail: (data.contact_email as string | null) ?? null, note: (data.note as string | null) ?? null }
}

/** Id and name of every company, for pickers; [] before 149. */
export async function companyOptions(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await createAdminClient().from('companies').select('id, name').order('name')
  return error ? [] : (data ?? []).map(c => ({ id: c.id as string, name: c.name as string }))
}

/** A student's own company id (null = none; undefined before 149). */
export async function loadStudentCompany(studentId: string): Promise<string | null | undefined> {
  const { data, error } = await createAdminClient().from('profiles').select('company_id').eq('id', studentId).maybeSingle()
  if (error) return undefined
  return (data?.company_id as string | null) ?? null
}
