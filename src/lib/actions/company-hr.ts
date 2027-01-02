'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { ROLE_LABELS_UK, canManageStudentGroups, toRole, type Role } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadCompany } from '@/lib/school/companies'
import { oneTimeTokenHash, sendLetter } from '@/lib/school/invite-server'
import { cleanStudentInput } from '@/lib/school/add-student-core'
import { teacherSignInLink } from '@/lib/school/teachers-core'
import { decideHrInvite, hrLetter, hrMessage } from '@/lib/hr/invite-core'

// Stage 16: coordinators / admins invite a company's HR from its card and
// take the access away. Service role after the role check.

const UUID_RE = /^[0-9a-f-]{36}$/i
const likeLiteral = (s: string) => s.replace(/[\\%_]/g, c => `\\${c}`)

export type HrInviteResult =
  | { ok: true; id: string; sent: boolean; message: string; moved: boolean }
  | { ok: false; error: string }

async function staff() {
  const me = await getCurrentProfile()
  return me && canManageStudentGroups(me.role) ? me : null
}

export async function inviteCompanyHr(companyId: string, rawName: string, rawEmail: string): Promise<HrInviteResult> {
  const me = await staff()
  if (!me) return { ok: false, error: 'Запрошувати HR можуть лише координатори й адміни.' }
  if (!UUID_RE.test(companyId)) return { ok: false, error: 'Невідома компанія.' }
  const company = await loadCompany(companyId)
  if (!company) return { ok: false, error: 'Невідома компанія.' }
  const clean = cleanStudentInput(rawName, rawEmail)
  if ('error' in clean) return { ok: false, error: clean.error }
  const { fullName, email } = clean
  const admin = createAdminClient()
  const { data: existing, error: lookupError } = await admin.from('profiles').select('id, role').ilike('email', likeLiteral(email))
  if (lookupError) return { ok: false, error: 'Не вдалося перевірити email. Спробуйте ще раз.' }
  const decision = decideHrInvite((existing ?? []).map(p => ({ id: p.id as string, role: toRole(p.role) })))
  if (decision.kind === 'taken') return { ok: false, error: `Цей email належить акаунту з роллю «${ROLE_LABELS_UK[decision.role as Role] ?? decision.role}». Для HR потрібен інший email.` }

  let id: string
  if (decision.kind === 'hr') {
    id = decision.id
    const { error } = await admin.from('profiles').update({ company_id: companyId, full_name: fullName }).eq('id', id)
    if (error) return { ok: false, error: 'Не вдалося зберегти.' }
    await admin.auth.admin.updateUserById(id, { ban_duration: 'none' })
  } else {
    const { data: created, error: createError } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: fullName, signup_source: 'school_hr' } })
    if (createError || !created?.user) {
      console.error('[inviteCompanyHr] createUser failed:', createError?.message)
      return { ok: false, error: createError && /already|registered|exists/i.test(createError.message) ? 'Акаунт із цим email існує, але без профілю. Попросіть адміна перевірити.' : 'Не вдалося створити акаунт. Спробуйте ще раз.' }
    }
    id = created.user.id
    const { error } = await admin.from('profiles').upsert({ id, role: 'hr', full_name: fullName, email, company_id: companyId, signup_source: 'school' }, { onConflict: 'id' })
    if (error) {
      console.error('[inviteCompanyHr] profile write failed:', error.message)
      await admin.auth.admin.deleteUser(id)
      return { ok: false, error: /check|role/i.test(error.message) ? 'Спершу запустіть міграцію 164.' : 'Не вдалося зберегти HR. Нічого не створено.' }
    }
  }
  const hash = await oneTimeTokenHash(email)
  const { sent } = await sendLetter(email, hrLetter(fullName, company.name, email, hash ? teacherSignInLink(email, hash) : undefined))
  revalidatePath(`/school/companies/${companyId}`)
  return { ok: true, id, sent, message: hrMessage(fullName, company.name, email), moved: decision.kind === 'hr' }
}

/** Take the HR's access away (sign-in blocked, data kept) or give it back. */
export async function setHrBlocked(id: string, blocked: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = await staff()
  if (!me) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(id)) return { ok: false, error: 'Невідомий акаунт.' }
  const admin = createAdminClient()
  const { data: p } = await admin.from('profiles').select('role, company_id').eq('id', id).maybeSingle()
  if (!p || p.role !== 'hr') return { ok: false, error: 'Тут лише акаунти HR.' }
  const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: blocked ? '876000h' : 'none' })
  if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  if (p.company_id) revalidatePath(`/school/companies/${p.company_id}`)
  return { ok: true }
}
