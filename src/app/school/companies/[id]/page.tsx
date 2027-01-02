import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Building2, Mail, User as UserIcon } from 'lucide-react'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups } from '@/lib/student-groups/server'
import { staffList } from '@/lib/tutor/access'
import { loadCompany, loadCompanyLinks } from '@/lib/school/companies'
import { companyPeople } from '@/lib/school/companies-core'
import { readStudentStatus, STUDENT_STATUS_LABELS_UK } from '@/lib/school/student-status'
import { CompanyPeople, type CompanyStudentRow } from '@/components/school/company-people'
import { CompanyHr, type CompanyHrRow } from '@/components/school/company-hr'

export const dynamic = 'force-dynamic'

// One company (149): its groups and its individual students (a company can
// have both), its HR (stage 16) and «View as HR».
export default async function SchoolCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) redirect('/school')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const company = await loadCompany(id)
  if (!company) notFound()
  const groups = await loadAllGroups()
  const links = await loadCompanyLinks(groups)
  const people = companyPeople(links, id)
  const mine = groups.filter(g => g.companyId === id)
  const tutors = await staffList(mine.map(g => g.tutorId))
  const schoolTutors = tutors.filter(t => t.school).map(t => ({ id: t.id, name: t.name }))
  const ids = [...new Set([...people.individual, ...people.inGroups])]
  const { data: profiles } = ids.length
    ? await createAdminClient().from('profiles').select('id, full_name, email, student_status').in('id', ids)
    : { data: [] as { id: string; full_name: string | null; email: string | null; student_status: string | null }[] }
  const groupNames = (sid: string) => mine.filter(g => g.members.some(m => m.id === sid)).map(g => g.name)
  const row = (sid: string): CompanyStudentRow => {
    const p = (profiles ?? []).find(x => x.id === sid)
    return { id: sid, name: (p?.full_name as string | null) || (p?.email as string | null) || 'Студент', email: (p?.email as string | null) ?? null, status: STUDENT_STATUS_LABELS_UK[readStudentStatus(p?.student_status as string | null)], groups: groupNames(sid) }
  }
  const byName = (a: CompanyStudentRow, b: CompanyStudentRow) => a.name.localeCompare(b.name)
  // Stage 16: the company's HR accounts (before 164 there are none).
  const { data: hrProfiles } = await createAdminClient().from('profiles').select('id, full_name, email').eq('role', 'hr').eq('company_id', id)
  const hrRows: CompanyHrRow[] = await Promise.all((hrProfiles ?? []).map(async h => {
    const { data: u } = await createAdminClient().auth.admin.getUserById(h.id as string)
    const banned = (u?.user as { banned_until?: string | null } | undefined)?.banned_until
    return { id: h.id as string, name: (h.full_name as string | null) || (h.email as string | null) || 'HR', email: (h.email as string | null) ?? null, blocked: !!banned && Date.parse(banned) > Date.now(), signedIn: !!u?.user?.last_sign_in_at }
  }))

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href="/school/companies" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="w-4 h-4" />Компанії</Link>
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-lilac-500 text-white shadow-md"><Building2 className="w-6 h-6" /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold text-slate-900">{company.name}</h1>
            <p className="flex flex-wrap gap-x-4 text-sm text-slate-500">
              {company.contactName && <span className="inline-flex items-center gap-1"><UserIcon className="w-3.5 h-3.5" />{company.contactName}</span>}
              {company.contactEmail && <a href={`mailto:${company.contactEmail}`} className="inline-flex items-center gap-1 hover:text-brand-700"><Mail className="w-3.5 h-3.5" />{company.contactEmail}</a>}
              {company.note && <span>{company.note}</span>}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:max-w-lg">
          {[['Групи', people.groupIds.length], ['Індивідуально', people.individual.length], ['Усього студентів', people.all.length]].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200/80"><p className="text-2xl font-bold tabular-nums text-slate-900">{v}</p><p className="text-xs text-slate-500">{l}</p></div>
          ))}
        </div>
      </div>
      <CompanyPeople
        companyId={id}
        companyName={company.name}
        tutors={schoolTutors}
        groups={mine.map(g => ({ id: g.id, name: g.name, tutor: tutors.find(t => t.id === g.tutorId)?.name ?? null, members: g.members.filter(m => links.status.get(m.id) !== 'left').length }))}
        freeGroups={groups.filter(g => !g.companyId).map(g => ({ id: g.id, name: g.name }))}
        individual={people.individual.map(row).sort(byName)}
        inGroups={people.inGroups.map(row).sort(byName)}
      />
      <CompanyHr companyId={id} rows={hrRows} />
    </div>
  )
}
