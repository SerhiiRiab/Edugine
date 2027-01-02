import Link from 'next/link'
import { redirect } from 'next/navigation'
import { User, Users } from 'lucide-react'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadSchoolStudents } from '@/lib/school/students'
import { filterStudents, isLearning } from '@/lib/school/students-core'
import { companyOptions, loadCompanyLinks } from '@/lib/school/companies'
import { companiesOf, matchesCompanies } from '@/lib/school/companies-core'
import { loadLearning } from '@/lib/school/learning'
import { AddStudent } from '@/components/school/add-student'
import { AddedBy } from '@/components/school/student-cells'
import { staffList } from '@/lib/tutor/access'
import { readStatusFilter, STUDENT_STATUSES, STUDENT_STATUS_LABELS_UK, type StudentStatus } from '@/lib/school/student-status'
import { ukCount, UK } from '@/lib/ui/plural-uk'

export const dynamic = 'force-dynamic'

const STATUS_BADGE: Record<StudentStatus, string> = {
  not_enrolled: 'bg-slate-100 text-slate-600',
  learning: 'bg-emerald-50 text-emerald-700',
  paused: 'bg-amber-50 text-amber-700',
  left: 'bg-rose-50 text-rose-700',
}

// «Студенти» (owner, 2027-01-02): the people who learn — how (group «…» /
// one to one), company, teacher, status. People who only took the test or
// asked for a trial are in «Воронка»; every account with its role is in
// «Акаунти».
export default async function SchoolStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tutor?: string; status?: string; company?: string; form?: string; tab?: string }>
}) {
  await requireRole(canUseSchoolCabinet)
  const sp = await searchParams
  if (sp.tab === 'accounts') redirect('/school/accounts')
  const { q = '', tutor = 'all', status: statusParam, company = 'all', form = 'all' } = sp
  const status = readStatusFilter(statusParam)
  const [all, staff, links, companies, learning] = await Promise.all([loadSchoolStudents(), staffList(), loadCompanyLinks(), companyOptions(), loadLearning()])
  const companyName = new Map(companies.map(c => [c.id, c.name]))
  const staffName = new Map(staff.map(t => [t.id, t.name]))

  const learners = all
    .map(r => {
      const groups = learning.groupsOf.get(r.id) ?? []
      const own = learning.ownOf.get(r.id)
      const individual = !!own?.length
      // Teachers: the groups', the one-to-one slots', the main tutor.
      const tutorIds = [...new Set([...groups.map(g => g.tutorId), ...(own ?? []), r.tutorFromTrial ? null : r.tutorId].filter((x): x is string => !!x))]
      return { r, groups, individual, tutorIds }
    })
    .filter(x => isLearning(x.r.status, x.groups.length > 0, x.individual))

  const byQuery = new Set(filterStudents(learners.map(x => x.r), q, false).map(r => r.id))
  const rows = learners.filter(x =>
    byQuery.has(x.r.id) &&
    (status === 'all' || (status === 'active' ? x.r.status !== 'left' : x.r.status === status)) &&
    (tutor === 'all' || (tutor === 'none' ? x.tutorIds.length === 0 : x.tutorIds.includes(tutor))) &&
    (form === 'all' || (form === 'group' ? x.groups.length > 0 : x.individual)) &&
    matchesCompanies(companiesOf(links, x.r.id), company),
  )
  const filtered = q || tutor !== 'all' || status !== 'active' || company !== 'all' || form !== 'all'
  const name = (id: string) => staffName.get(id) ?? all.find(r => r.tutorId === id)?.tutor ?? 'Викладач'
  const select = 'rounded-lg border border-slate-300 bg-white px-3 py-1.5'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Студенти</h1>
          <p className="text-sm text-slate-500 mt-1">
            {ukCount(learners.filter(x => x.r.status !== 'left').length, UK.student)} навчаються. Нові люди до початку навчання — у <Link href="/school/funnel" className="text-brand-700 hover:underline">«Воронці»</Link>.
          </p>
        </div>
        <AddStudent tutors={staff.map(t => ({ id: t.id, name: t.name }))} />
      </div>

      <form className="flex flex-wrap items-center gap-3 text-sm" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Ім’я або email" className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-300" />
        <select name="form" defaultValue={form} aria-label="Як навчається" className={select}>
          <option value="all">Групи й індивідуально</option>
          <option value="group">У групі</option>
          <option value="individual">Індивідуально</option>
        </select>
        {companies.length > 0 && (
          <select name="company" defaultValue={company} aria-label="Компанія" className={select}>
            <option value="all">Усі компанії</option>
            <option value="none">Приватні клієнти</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <select name="tutor" defaultValue={tutor} aria-label="Викладач" className={select}>
          <option value="all">Усі викладачі</option>
          <option value="none">Без викладача</option>
          {staff.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select name="status" defaultValue={status} aria-label="Статус" className={select}>
          <option value="active">Усі, крім тих, що пішли</option>
          {STUDENT_STATUSES.filter(s => s !== 'not_enrolled').map(s => <option key={s} value={s}>{STUDENT_STATUS_LABELS_UK[s]}</option>)}
          <option value="all">Усі</option>
        </select>
        <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1.5 font-medium text-white hover:bg-brand-700">Знайти</button>
        {filtered && <Link href="/school/students" className="text-slate-500 hover:text-slate-800">Скинути</Link>}
      </form>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          {learners.length === 0 ? 'Ще ніхто не навчається: додайте студента в групу або налаштуйте індивідуальне навчання.' : 'Ніхто не підходить.'}
        </p>
      ) : (
        <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Студент</th>
                <th className="px-4 py-3 font-medium">Як навчається</th>
                <th className="px-4 py-3 font-medium">Компанія</th>
                <th className="px-4 py-3 font-medium">Викладач</th>
                <th className="px-4 py-3 font-medium">Статус</th>
                <th className="px-4 py-3 font-medium">Вхід</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ r, groups, individual, tutorIds }) => {
                const cos = companiesOf(links, r.id)
                return (
                  <tr key={r.id} className="hover:bg-slate-50 align-top">
                    <td className="px-4 py-3">
                      <Link href={`/school/students/${r.id}`} className="font-medium text-brand-700 hover:underline">{r.name || 'Студент'}</Link>
                      {r.email && <div className="text-xs text-slate-500">{r.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {groups.map(g => (
                          <Link key={g.id} href={`/school/groups/${g.id}`} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100"><Users className="w-3 h-3" />Група «{g.name}»</Link>
                        ))}
                        {individual && (
                          <Link href={`/school/groups/student/${r.id}`} className="inline-flex items-center gap-1 rounded-full bg-lilac-50 px-2.5 py-0.5 text-xs font-medium text-lilac-900 ring-1 ring-lilac-200 hover:bg-lilac-100"><User className="w-3 h-3" />Індивідуально</Link>
                        )}
                        {!groups.length && !individual && <span className="text-xs text-slate-400">ще не призначено</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {cos.length
                        ? cos.map(c => <Link key={c} href={`/school/companies/${c}`} className="mr-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200">{companyName.get(c) ?? 'Компанія'}</Link>)
                        : <span className="text-xs text-slate-400">приватний клієнт</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{tutorIds.length ? tutorIds.map(name).join(', ') : '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[r.status]}`}>{STUDENT_STATUS_LABELS_UK[r.status]}</span>
                    </td>
                    <td className="px-4 py-3"><AddedBy row={r} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
