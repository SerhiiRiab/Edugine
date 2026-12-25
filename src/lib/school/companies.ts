import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { all } from '@/lib/map/report'

export interface CompanyRow {
  id: string
  name: string
  contactName: string | null
  contactEmail: string | null
  note: string | null
  students: number
  learning: number
}

/** Every company with its student counts; null before 149. Caller checks the role. */
export async function loadCompanies(): Promise<CompanyRow[] | null> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('companies').select('id, name, contact_name, contact_email, note').order('name')
  if (error) return null
  const links = await loadStudentCompanies()
  return (data ?? []).map(c => {
    const mine = [...links.values()].filter(l => l.companyId === c.id)
    return {
      id: c.id as string,
      name: c.name as string,
      contactName: (c.contact_name as string | null) ?? null,
      contactEmail: (c.contact_email as string | null) ?? null,
      note: (c.note as string | null) ?? null,
      students: mine.filter(l => l.status !== 'left').length,
      learning: mine.filter(l => l.status === 'learning').length,
    }
  })
}

/** student id → company (and status) for students with a company; empty before 149. */
export async function loadStudentCompanies(): Promise<Map<string, { companyId: string; status: string | null }>> {
  const admin = createAdminClient()
  try {
    const rows = await all<{ id: string; company_id: string; student_status: string | null }>((f, t) =>
      admin.from('profiles').select('id, company_id, student_status').eq('role', 'student').not('company_id', 'is', null).range(f, t))
    return new Map(rows.map(r => [r.id, { companyId: r.company_id, status: r.student_status }]))
  } catch {
    return new Map()
  }
}

/** Id and name of every company, for pickers; [] before 149. */
export async function companyOptions(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await createAdminClient().from('companies').select('id, name').order('name')
  return error ? [] : (data ?? []).map(c => ({ id: c.id as string, name: c.name as string }))
}

/** A student's company id (null = none / before 149). */
export async function loadStudentCompany(studentId: string): Promise<string | null | undefined> {
  const { data, error } = await createAdminClient().from('profiles').select('company_id').eq('id', studentId).maybeSingle()
  if (error) return undefined
  return (data?.company_id as string | null) ?? null
}
