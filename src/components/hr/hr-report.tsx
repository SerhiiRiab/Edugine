import Link from 'next/link'
import { BookCheck, CalendarCheck, Sparkles, TrendingUp, Users } from 'lucide-react'
import { HR_PERIODS, hrSummary, pct, type HrEmployee, type HrPeriod } from '@/lib/hr/report-core'

// The company report (stage 16), Ukrainian: the HR cabinet and the school's
// «View as HR» preview render the same thing. Attendance, homework, level,
// skills — never test answers, staff notes or vocabulary.

const PERIOD_LABEL: Record<HrPeriod, string> = { 30: '30 днів', 90: '3 місяці', 365: 'Рік' }

function Bar({ value, tone }: { value: number | null; tone: string }) {
  if (value === null) return <span className="text-slate-400">—</span>
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full ${tone}`} style={{ width: `${value}%` }} /></span>
      <span className="tabular-nums text-slate-700">{value}%</span>
    </span>
  )
}

export function HrReport({ rows, period, basePath }: { rows: HrEmployee[]; period: HrPeriod; basePath: string }) {
  const s = hrSummary(rows)
  const tiles = [
    { label: 'Співробітників навчається', value: s.employees, icon: Users },
    { label: 'Відвідування', value: s.attendance === null ? '—' : `${s.attendance}%`, icon: CalendarCheck },
    { label: 'Домашнє виконано', value: s.homework === null ? '—' : `${s.homework}%`, icon: BookCheck },
    { label: 'Нових умінь за період', value: s.closed, icon: Sparkles },
    { label: 'Підвищили рівень', value: s.levelUp, icon: TrendingUp },
  ]
  return (
    <div className="space-y-6">
      <nav className="flex w-fit gap-1 rounded-full bg-white p-1 ring-1 ring-slate-200/80">
        {HR_PERIODS.map(p => (
          <Link key={p} href={`${basePath}?days=${p}`} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${p === period ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>{PERIOD_LABEL[p]}</Link>
        ))}
      </nav>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(t => (
          <div key={t.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 shadow-sm">
            <t.icon className="mb-2 h-5 w-5 text-brand-500" />
            <p className="text-2xl font-bold tabular-nums text-slate-900">{t.value}</p>
            <p className="text-xs text-slate-500">{t.label}</p>
          </div>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 ring-1 ring-slate-200/80">Поки ніхто зі співробітників не навчається.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Співробітник</th>
                <th className="px-4 py-3 font-medium">Відвідування</th>
                <th className="px-4 py-3 font-medium">Домашнє</th>
                <th className="px-4 py-3 font-medium">Рівень</th>
                <th className="px-4 py-3 font-medium">Уміння</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(r => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{r.name}</p>
                    <p className="text-xs text-slate-500">{r.learns.join(' · ') || '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Bar value={pct(r.lessons.attended, r.lessons.planned)} tone="bg-emerald-500" />
                    <p className="mt-0.5 text-xs text-slate-500">{r.lessons.planned ? `${Math.min(r.lessons.attended, r.lessons.planned)} з ${r.lessons.planned} уроків` : 'уроків за розкладом не було'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Bar value={pct(r.homework.done, r.homework.given)} tone="bg-brand-500" />
                    <p className="mt-0.5 text-xs text-slate-500">{r.homework.given ? `${r.homework.done} з ${r.homework.given}${r.homework.score !== null ? ` · результат ${r.homework.score}%` : ''}` : 'не було'}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {r.levelStart || r.levelNow ? (
                      <span className="font-semibold text-slate-800">{r.levelStart ?? '—'} → <span className={r.levelStart && r.levelNow && r.levelNow > r.levelStart ? 'text-emerald-700' : ''}>{r.levelNow ?? '—'}</span></span>
                    ) : <span className="text-slate-400">ще не визначено</span>}
                    <p className="text-xs text-slate-500">на початку → зараз</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold tabular-nums text-slate-800">{r.skills.closed > 0 ? `+${r.skills.closed}` : '0'} <span className="font-normal text-slate-500">за період</span></p>
                    <p className="text-xs text-slate-500">усього вміє: {r.skills.known}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-400">Відвідування — уроки за розкладом, на яких співробітник виконував вправи; перенесені уроки й паузи не рахуються. Рівень — за картою знань EnGlobal (орієнтовно). Уміння — навички з карти, які співробітник опанував.</p>
    </div>
  )
}
