import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { toRole } from '@/lib/auth/roles'
import { sortTeachers, type TeacherRow } from './teachers-core'

// Stage 1c: rows for /school/teachers (service role; admins only call it).
// School staff (coordinators, admins, Englobal tutors) plus tutors who are
// not Englobal (any more) but still named on school students or groups, or
// were added by the school.

type AuthInfo = { lastSignInAt: string | null; blocked: boolean }

async function loadAuthInfo(admin: ReturnType<typeof createAdminClient>): Promise<Map<string, AuthInfo>> {
  const out = new Map<string, AuthInfo>()
  const perPage = 1000
  const now = Date.now()
  try {
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
      if (error) throw error
      for (const u of data.users) {
        const banned = (u as { banned_until?: string | null }).banned_until
        out.set(u.id, { lastSignInAt: u.last_sign_in_at ?? null, blocked: !!banned && Date.parse(banned) > now })
      }
      if (data.users.length < perPage) break
    }
  } catch (e) {
    console.error('[teachers] listUsers', e instanceof Error ? e.message : e)
  }
  return out
}

type P = { id: string; full_name: string | null; email: string | null; role: string; school_tutor: boolean | null; added_at?: string | null }

/** `everyTutor`: also tutors with no link to the school (the old accounts to review, 15д). */
export async function loadTeachers(opts: { everyTutor?: boolean } = {}): Promise<TeacherRow[]> {
  const admin = createAdminClient()
  let people: P[] = []
  const withAdded = await admin
    .from('profiles')
    .select('id, full_name, email, role, school_tutor, added_at')
    .in('role', ['tutor', 'coordinator', 'admin'])
    .limit(5000)
  if (withAdded.error) {
    const plain = await admin.from('profiles').select('id, full_name, email, role, school_tutor').in('role', ['tutor', 'coordinator', 'admin']).limit(5000)
    people = (plain.data ?? []) as P[]
  } else people = (withAdded.data ?? []) as P[]

  const [mains, trials, groups, auth] = await Promise.all([
    admin.from('profiles').select('tutor_id, student_status').not('tutor_id', 'is', null).limit(10000),
    admin.from('trial_requests').select('tutor_id, student_id').not('tutor_id', 'is', null).limit(10000),
    admin.from('student_groups').select('id, tutor_id, student_group_members(student_id)').not('tutor_id', 'is', null),
    loadAuthInfo(admin),
  ])

  const main = new Map<string, number>()
  if (!mains.error) {
    for (const r of mains.data ?? []) {
      if (r.student_status === 'left') continue
      main.set(r.tutor_id as string, (main.get(r.tutor_id as string) ?? 0) + 1)
    }
  }
  const trial = new Map<string, Set<string>>()
  for (const r of trials.data ?? []) {
    const set = trial.get(r.tutor_id as string) ?? new Set<string>()
    set.add(r.student_id as string)
    trial.set(r.tutor_id as string, set)
  }
  const grp = new Map<string, { groups: number; students: Set<string> }>()
  for (const g of (groups.data ?? []) as unknown as { tutor_id: string; student_group_members: { student_id: string }[] }[]) {
    const e = grp.get(g.tutor_id) ?? { groups: 0, students: new Set<string>() }
    e.groups++
    for (const m of g.student_group_members) e.students.add(m.student_id)
    grp.set(g.tutor_id, e)
  }

  const rows: TeacherRow[] = []
  for (const p of people) {
    const role = toRole(p.role)
    if (role !== 'tutor' && role !== 'coordinator' && role !== 'admin') continue
    const school = role !== 'tutor' || !!p.school_tutor
    const row: TeacherRow = {
      id: p.id,
      name: p.full_name || p.email || 'Teacher',
      email: p.email,
      role,
      school,
      mainStudents: main.get(p.id) ?? 0,
      trialStudents: trial.get(p.id)?.size ?? 0,
      groupStudents: grp.get(p.id)?.students.size ?? 0,
      groups: grp.get(p.id)?.groups ?? 0,
      lastSignInAt: auth.get(p.id)?.lastSignInAt ?? null,
      blocked: auth.get(p.id)?.blocked ?? false,
      addedAt: p.added_at ?? null,
    }
    const linked = row.mainStudents + row.trialStudents + row.groups > 0 || !!row.addedAt
    if (school || linked || opts.everyTutor) rows.push(row)
  }
  return sortTeachers(rows)
}
