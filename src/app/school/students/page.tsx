import Link from 'next/link'
import { AllAccounts } from '@/components/school/all-accounts'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadSchoolStudents } from '@/lib/school/students'
import { filterStudents, MAP_STATES, type StudentListRow } from '@/lib/school/students-core'
import { companyOptions, loadCompanyLinks } from '@/lib/school/companies'
import { companiesOf, matchesCompanies } from '@/lib/school/companies-core'
import { isTrialStatus, STATUS_LABELS_UK } from '@/lib/trial/types'
import type { MapState } from '@/lib/map/engine'
import { AddStudent, ResendInviteButton } from '@/components/school/add-student'
import { inviteStatus } from '@/lib/school/add-student-core'
import { staffList } from '@/lib/tutor/access'
import {
  matchesTutorStatus,
  readStatusFilter,
  STUDENT_STATUSES,
  STUDENT_STATUS_LABELS_UK,
  type StudentStatus,
} from '@/lib/school/student-status'
import { ukCount, UK } from '@/lib/ui/plural-uk'

const STATUS_BADGE: Record<StudentStatus, string> = {
  not_enrolled: 'bg-slate-100 text-slate-600',
  learning: 'bg-emerald-50 text-emerald-700',
  paused: 'bg-amber-50 text-amber-700',
  left: 'bg-rose-50 text-rose-700',
}

export const dynamic = 'force-dynamic'

function StudentTabs({ tab }: { tab: 'students' | 'accounts' }) {
  const cls = (on: boolean) => `whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium ${on ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`
  return (
    <nav className="flex w-fit gap-1 rounded-full bg-white p-1 ring-1 ring-slate-200/80">
      <Link href="/school/students" className={cls(tab === 'students')}>Студенти</Link>
      <Link href="/school/students?tab=accounts" className={cls(tab === 'accounts')}>Усі акаунти</Link>
    </nav>
  )
}

// Staff UI, English. Colours match the student map (STATE_META).
const STATE_EN: Record<MapState, { label: string; bar: string }> = {
  knows: { label: 'Знаєте', bar: 'bg-emerald-500' },
  passive: { label: 'Впізнаєте', bar: 'bg-sky-500' },
  border: { label: 'Ростете', bar: 'bg-amber-500' },
  fog: { label: 'Не перевірено', bar: 'bg-slate-300' },
  fading: { label: 'Забувається', bar: 'bg-rose-500' },
}

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

/** Students the school added: who, invitation, signed in yet. */
function AddedBy({ row }: { row: StudentListRow }) {
  const school = row.school
  if (!school) return <span className="text-slate-400">—</span>
  const status = inviteStatus(school.lastSignInAt)
  return (
    <div className="space-y-1 min-w-44">
      <div className="text-slate-600">
        {school.addedBy ?? 'Школа'} <span className="text-xs text-slate-400">· {fmtDate(school.addedAt)}</span>
      </div>
      {status.kind === 'signed_in' ? (
        <div className="text-xs text-emerald-700">Входив(-ла) {fmtDate(status.at)}</div>
      ) : (
        <>
          <div className="text-xs text-amber-700">Запрошено, ще не входив(-ла)</div>
          <div className="text-xs text-slate-500">
            {school.inviteSentAt ? <>Запрошення надіслано {fmtDate(school.inviteSentAt)}</> : 'Лист-запрошення не надіслано'}
          </div>
          <ResendInviteButton studentId={row.id} compact />
        </>
      )}
    </div>
  )
}

function MapBar({ row }: { row: StudentListRow }) {
  if (!row.counts) return <span className="text-xs text-slate-400">Карти ще немає</span>
  const counts = row.counts
  const total = MAP_STATES.reduce((n, s) => n + counts[s], 0) || 1
  const title = MAP_STATES.filter(s => counts[s] > 0).map(s => `${STATE_EN[s].label}: ${counts[s]}`).join(' · ')
  return (
    <div className="space-y-1 min-w-40" title={title}>
      <div className="flex h-2.5 w-40 overflow-hidden rounded-full bg-slate-100">
        {MAP_STATES.filter(s => counts[s] > 0).map(s => (
          <span key={s} className={STATE_EN[s].bar} style={{ width: `${(counts[s] / total) * 100}%` }} />
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {counts.knows} знаєте · {counts.border} ростете{row.provisional > 0 && <> · {row.provisional} попередньо</>}
      </p>
    </div>
  )
}

export default async function SchoolStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; map?: string; tutor?: string; status?: string; company?: string; tab?: string }>
}) {
  await requireRole(canUseSchoolCabinet)
  const sp = await searchParams
  // 15ґ: «Users» is the «All accounts» tab here.
  if (sp.tab === 'accounts') {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-slate-900">Студенти</h1>
        <StudentTabs tab="accounts" />
        <AllAccounts />
      </div>
    )
  }
  const { q = '', map, tutor = 'all', status: statusParam, company = 'all' } = sp
  const withMapOnly = map === '1'
  const status = readStatusFilter(statusParam)
  const [all, staff, links, companies] = await Promise.all([loadSchoolStudents(), staffList(), loadCompanyLinks(), companyOptions()])
  const companyName = new Map(companies.map(c => [c.id, c.name]))
  const rows = filterStudents(all, q, withMapOnly).filter(r => matchesTutorStatus(r, tutor, status) && matchesCompanies(companiesOf(links, r.id), company))
  // The tutor filter lists school staff plus anyone already named on a row.
  const tutorOptions = new Map(staff.map(t => [t.id, t.name]))
  for (const r of all) if (r.tutorId && r.tutor && !tutorOptions.has(r.tutorId)) tutorOptions.set(r.tutorId, r.tutor)
  const filtered = q || withMapOnly || tutor !== 'all' || status !== 'active' || company !== 'all'
  const withMap = all.filter(r => r.counts).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Студенти</h1>
        <p className="text-sm text-slate-500 mt-1">
          {ukCount(all.length, UK.student)}, {withMap} з картою знань. Відкрийте студента, щоб побачити повну карту, наступні кроки, відповіді тесту й записати урок.
        </p>
      </div>
      <AddStudent tutors={staff.map(t => ({ id: t.id, name: t.name }))} />
      </div>
      <StudentTabs tab="students" />

      <form className="flex flex-wrap items-center gap-3 text-sm" method="get">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Ім’я або email"
          className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
        <select name="tutor" defaultValue={tutor} aria-label="Викладач" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">
          <option value="all">Усі викладачі</option>
          <option value="none">Без викладача</option>
          {[...tutorOptions].map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <select name="status" defaultValue={status} aria-label="Статус" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">
          <option value="active">Усі, крім тих, що пішли</option>
          {STUDENT_STATUSES.map(s => (
            <option key={s} value={s}>{STUDENT_STATUS_LABELS_UK[s]}</option>
          ))}
          <option value="all">Усі</option>
        </select>
        {companies.length > 0 && (
          <select name="company" defaultValue={company} aria-label="Компанія" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">
            <option value="all">Усі компанії</option>
            <option value="none">Приватні клієнти</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <label className="inline-flex items-center gap-2 text-slate-600">
          <input type="checkbox" name="map" value="1" defaultChecked={withMapOnly} className="rounded border-slate-300" />
          Лише з картою
        </label>
        <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1.5 font-medium text-white hover:bg-brand-700">Показати ще</button>
        {filtered && <Link href="/school/students" className="text-slate-500 hover:text-slate-800">Скинути</Link>}
      </form>

      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
        {MAP_STATES.map(s => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${STATE_EN[s].bar}`} />
            {STATE_EN[s].label}
          </span>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          {all.length === 0 ? 'Студентів ще немає.' : 'Ніхто не підходить.'}
        </p>
      ) : (
        <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Студент</th>
                <th className="px-4 py-3 font-medium">Карта</th>
                <th className="px-4 py-3 font-medium">Тест</th>
                <th className="px-4 py-3 font-medium">Пробний урок</th>
                <th className="px-4 py-3 font-medium">Статус</th>
                <th className="px-4 py-3 font-medium">Викладач</th>
                <th className="px-4 py-3 font-medium">Зареєструвався(-лась)</th>
                <th className="px-4 py-3 font-medium">Хто додав</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3">
                    <Link href={`/school/students/${r.id}`} className="font-medium text-brand-700 hover:underline">
                      {r.name || 'Студент'}
                    </Link>
                    {r.email && <div className="text-xs text-slate-500">{r.email}</div>}
                    {companiesOf(links, r.id).map(c => <Link key={c} href={`/school/companies/${c}`} className="mr-1 mt-0.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 hover:bg-brand-100">{companyName.get(c) ?? 'Компанія'}</Link>)}
                  </td>
                  <td className="px-4 py-3"><MapBar row={r} /></td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {r.test === 'finished' ? fmtDate(r.testFinishedAt) : r.test === 'in_progress' ? <span className="text-amber-600">Триває</span> : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {r.trialStatus ? (isTrialStatus(r.trialStatus) ? STATUS_LABELS_UK[r.trialStatus] : r.trialStatus) : '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[r.status]}`}>{STUDENT_STATUS_LABELS_UK[r.status]}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {r.tutor ?? '—'}
                    {r.tutorFromTrial && <div className="text-xs text-slate-400">пробний урок</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{fmtDate(r.registeredAt)}</td>
                  <td className="px-4 py-3"><AddedBy row={r} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
