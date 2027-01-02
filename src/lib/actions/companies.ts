'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { cleanCompany, type CompanyInput } from '@/lib/school/companies-core'
import { createStudentGroup } from '@/lib/actions/student-groups'

type Result = { ok: true; id?: string } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f-]{36}$/i
const MISSING = /companies|company_id|relation|column/i

async function staff() {
  const me = await getCurrentProfile()
  return me && canManageStudentGroups(me.role) ? me : null
}

function refresh(studentId?: string) {
  revalidatePath('/school/companies', 'layout')
  revalidatePath('/school/groups')
  revalidatePath('/school/schedule')
  revalidatePath('/school/students')
  if (studentId) revalidatePath(`/school/students/${studentId}`)
}

/** Add a company (coordinators / admins). */
export async function createCompany(input: CompanyInput): Promise<Result> {
  const me = await staff()
  if (!me) return { ok: false, error: 'Немає доступу.' }
  const clean = cleanCompany(input)
  if (!clean.ok) return clean
  const { data, error } = await createAdminClient().from('companies').insert({ ...clean.value, created_by: me.user.id }).select('id').single()
  if (error) return { ok: false, error: error.code === '23505' ? 'Ця компанія вже є у списку.' : MISSING.test(error.message) ? 'Спершу запустіть міграцію 149.' : 'Не вдалося зберегти.' }
  refresh()
  return { ok: true, id: data.id as string }
}

/** Change a company's name, contact or note. */
export async function updateCompany(id: string, input: CompanyInput): Promise<Result> {
  if (!(await staff())) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(id)) return { ok: false, error: 'Невідома компанія.' }
  const clean = cleanCompany(input)
  if (!clean.ok) return clean
  const { error } = await createAdminClient().from('companies').update(clean.value).eq('id', id)
  if (error) return { ok: false, error: error.code === '23505' ? 'Інша компанія вже має цю назву.' : 'Не вдалося зберегти.' }
  refresh()
  return { ok: true }
}

/** Delete a company; its students stay, with no company. */
export async function deleteCompany(id: string): Promise<Result> {
  if (!(await staff())) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(id)) return { ok: false, error: 'Невідома компанія.' }
  const { error } = await createAdminClient().from('companies').delete().eq('id', id)
  if (error) return { ok: false, error: 'Не вдалося видалити.' }
  refresh()
  return { ok: true }
}

/** Set the company a student works at (null = none). */
export async function setStudentCompany(studentId: string, companyId: string | null): Promise<Result> {
  if (!(await staff())) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(studentId) || (companyId && !UUID_RE.test(companyId))) return { ok: false, error: 'Невідомий студент або компанія.' }
  const admin = createAdminClient()
  const { data: p } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (!p || toRole(p.role) !== 'student') return { ok: false, error: 'Компанія буває лише в студентів.' }
  const { error } = await admin.from('profiles').update({ company_id: companyId }).eq('id', studentId)
  if (error) return { ok: false, error: MISSING.test(error.message) ? 'Спершу запустіть міграцію 149.' : 'Не вдалося зберегти.' }
  refresh(studentId)
  return { ok: true }
}

/** Put a group in a company (null = none): the company's group lessons. */
export async function setGroupCompany(groupId: string, companyId: string | null): Promise<Result> {
  if (!(await staff())) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(groupId) || (companyId && !UUID_RE.test(companyId))) return { ok: false, error: 'Невідома група або компанія.' }
  const { error } = await createAdminClient().from('student_groups').update({ company_id: companyId }).eq('id', groupId)
  if (error) return { ok: false, error: MISSING.test(error.message) ? 'Спершу запустіть міграцію 150.' : 'Не вдалося зберегти.' }
  refresh()
  return { ok: true }
}

/** A new group for this company (name + teacher), straight from its card. */
export async function createCompanyGroup(companyId: string, name: string, tutorId: string | null): Promise<Result> {
  if (!(await staff())) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(companyId)) return { ok: false, error: 'Невідома компанія.' }
  const made = await createStudentGroup(name, tutorId)
  if (!made.ok) return made
  const linked = await setGroupCompany(made.id, companyId)
  if (!linked.ok) {
    // Don't leave a group with no company behind.
    await createAdminClient().from('student_groups').delete().eq('id', made.id)
    return linked
  }
  return { ok: true, id: made.id }
}
