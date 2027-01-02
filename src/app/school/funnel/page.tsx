import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadSchoolStudents } from '@/lib/school/students'
import { filterStudents, funnelStage, isLearning, FUNNEL_STAGES, FUNNEL_STAGE_LABELS, type FunnelStage } from '@/lib/school/students-core'
import { loadLearning } from '@/lib/school/learning'
import { loadSchoolResults } from '@/lib/trial/result-server'
import { loadTrialRequests } from '@/lib/trial/server'
import { loadStudentFunnel } from '@/lib/analytics/student-funnel'
import { isTrialStatus, STATUS_LABELS_UK } from '@/lib/trial/types'
import { staffList } from '@/lib/tutor/access'
import { AddedBy, fmtDate, MapBar } from '@/components/school/student-cells'
import { TrialRequestsTable } from '../trial-requests-table'
import { TrialResultsTable } from '../trial-results-table'
import { StudentFunnel } from '../student-funnel'

export const dynamic = 'force-dynamic'

const PERIODS = [7, 30, 0] as const

// «Воронка» (owner, 2027-01-02): new people before they start learning —
// took the test → has a map → asked for a trial → trial held → result →
// wants to enroll. Each person's step, the funnel numbers for a period and
// the trial requests / results (they used to be on /school/trials).
export default async function SchoolFunnelPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; stage?: string; days?: string }>
}) {
  await requireRole(canUseSchoolCabinet)
  const sp = await searchParams
  const q = sp.q ?? ''
  const stage = (FUNNEL_STAGES as readonly string[]).includes(sp.stage ?? '') ? (sp.stage as FunnelStage) : null
  const daysParam = Number(sp.days ?? 30)
  const days = (PERIODS as readonly number[]).includes(daysParam) ? daysParam : 30
  const admin = createAdminClient()
  const [all, learning, results, trials, funnel, { data: clusterRows }] = await Promise.all([
    loadSchoolStudents(),
    loadLearning(),
    loadSchoolResults(),
    loadTrialRequests(),
    loadStudentFunnel(days || null),
    admin.from('map_clusters').select('code, name'),
  ])
  const resultOf = new Map((results ?? []).map(r => [r.studentId, r.stage]))
  const people = all
    .filter(r => r.status !== 'left' && !isLearning(r.status, (learning.groupsOf.get(r.id) ?? []).length > 0, !!learning.ownOf.get(r.id)?.length))
    .map(r => ({ r, step: funnelStage(r, resultOf.get(r.id) ?? null) }))
  const count = (s: FunnelStage) => people.filter(p => p.step === s).length
  const byQuery = new Set(filterStudents(people.map(p => p.r), q, false).map(r => r.id))
  const rows = people
    .filter(p => byQuery.has(p.r.id) && (!stage || p.step === stage))
    .sort((a, b) => FUNNEL_STAGES.indexOf(b.step) - FUNNEL_STAGES.indexOf(a.step))
  const staff = await staffList((trials ?? []).map(t => t.tutorId))
  const clusterNames = Object.fromEntries((clusterRows ?? []).map(c => [c.code, c.name]))
  const newTrials = (trials ?? []).filter(t => t.status === 'new').length
  const waiting = (results ?? []).filter(r => r.stage === 'call' || r.stage === 'enroll').length
  const link = (s: FunnelStage | null) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (s) p.set('stage', s)
    if (days !== 30) p.set('days', String(days))
    const qs = p.toString()
    return `/school/funnel${qs ? `?${qs}` : ''}`
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Воронка</h1>
        <p className="text-sm text-slate-500 mt-1">
          Нові люди до початку навчання: тест → карта → пробний урок → результат → запис. Коли людина потрапляє в групу чи на індивідуальне навчання, вона переходить у <Link href="/school/students" className="text-brand-700 hover:underline">«Студенти»</Link>.
        </p>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={link(null)} className={`rounded-full px-3 py-1 font-medium ring-1 ${!stage ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'}`}>Усі · {people.length}</Link>
          {FUNNEL_STAGES.map(s => (
            <Link key={s} href={link(s)} className={`rounded-full px-3 py-1 font-medium ring-1 ${stage === s ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'}`}>
              {FUNNEL_STAGE_LABELS[s]} · {count(s)}
            </Link>
          ))}
        </div>
        <form className="flex flex-wrap items-center gap-3 text-sm" method="get">
          {stage && <input type="hidden" name="stage" value={stage} />}
          <input type="search" name="q" defaultValue={q} placeholder="Ім’я або email" className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-300" />
          <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1.5 font-medium text-white hover:bg-brand-700">Знайти</button>
          {(q || stage) && <Link href="/school/funnel" className="text-slate-500 hover:text-slate-800">Скинути</Link>}
        </form>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">{people.length === 0 ? 'Поки нікого: нові люди з’являться тут після реєстрації на тест.' : 'Ніхто не підходить.'}</p>
        ) : (
          <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">Людина</th>
                  <th className="px-4 py-3 font-medium">Крок</th>
                  <th className="px-4 py-3 font-medium">Карта</th>
                  <th className="px-4 py-3 font-medium">Тест</th>
                  <th className="px-4 py-3 font-medium">Пробний урок</th>
                  <th className="px-4 py-3 font-medium">Зареєструвався(-лась)</th>
                  <th className="px-4 py-3 font-medium">Хто додав</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ r, step }) => (
                  <tr key={r.id} className="hover:bg-slate-50 align-top">
                    <td className="px-4 py-3">
                      <Link href={`/school/students/${r.id}`} className="font-medium text-brand-700 hover:underline">{r.name || 'Без імені'}</Link>
                      {r.email && <div className="text-xs text-slate-500">{r.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${step === 'wants' ? 'bg-rose-50 text-rose-700' : step === 'registered' || step === 'testing' ? 'bg-slate-100 text-slate-600' : 'bg-brand-50 text-brand-800'}`}>{FUNNEL_STAGE_LABELS[step]}</span>
                    </td>
                    <td className="px-4 py-3"><MapBar row={r} /></td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {r.test === 'finished' ? fmtDate(r.testFinishedAt) : r.test === 'in_progress' ? <span className="text-amber-600">Триває</span> : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.trialStatus ? (isTrialStatus(r.trialStatus) ? STATUS_LABELS_UK[r.trialStatus] : r.trialStatus) : '—'}
                      {r.tutorFromTrial && r.tutor && <div className="text-xs text-slate-400">{r.tutor}</div>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">{fmtDate(r.registeredAt)}</td>
                    <td className="px-4 py-3"><AddedBy row={r} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="trials" className="space-y-3 scroll-mt-20">
        <h2 className="text-lg font-semibold text-slate-800">
          Заявки на пробний урок
          {newTrials > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-600 text-white">{newTrials} нових</span>}
        </h2>
        <p className="text-sm text-slate-500">Заявка з часом і викладачем з’являється в розкладі.</p>
        {trials === null ? (
          <p className="text-sm text-slate-500">Поки недоступно: запустіть міграції 091_trial_requests.sql і 093_trial_tutor.sql у Supabase.</p>
        ) : (
          <TrialRequestsTable rows={trials} clusterNames={clusterNames} staff={staff} />
        )}
      </section>

      {results !== null && (
        <section id="results" className="space-y-3 scroll-mt-20">
          <h2 className="text-lg font-semibold text-slate-800">
            Результати пробних уроків
            {waiting > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-600 text-white">{waiting} чекають</span>}
          </h2>
          <p className="text-sm text-slate-500">Хто відкрив результат і що натиснув: «Хоче дзвінок» — зателефонуйте; «Хоче записатися» — складіть розклад. Потім позначте опрацьованим.</p>
          <TrialResultsTable rows={results} />
        </section>
      )}

      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-800">Скільки людей пройшло кожен крок</h2>
          <div className="flex gap-1 rounded-full bg-slate-100 p-1 text-sm">
            {PERIODS.map(p => (
              <a key={p} href={`/school/funnel?days=${p}`} className={`rounded-full px-3 py-1 font-medium ${p === days ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                {p ? `${p} днів` : 'Увесь час'}
              </a>
            ))}
          </div>
        </div>
        {funnel === null ? (
          <p className="text-sm text-slate-500">Поки недоступно: запустіть міграцію 092_student_funnel_events.sql у Supabase.</p>
        ) : (
          <StudentFunnel steps={funnel} />
        )}
        <p className="text-xs text-slate-400">Різні люди на кожному кроці (посилання на тест — за браузером). Наші власні акаунти з позначкою exclude_from_analytics не рахуються.</p>
      </section>
    </div>
  )
}
