import type { ClusterReportRow, ItemReportRow } from '@/lib/map/report-core'

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '—')

function Flag({ on, tone, children }: { on: boolean; tone: 'amber' | 'rose' | 'sky'; children: React.ReactNode }) {
  if (!on) return <span className="text-slate-400">{children}</span>
  const cls = { amber: 'bg-amber-100 text-amber-800', rose: 'bg-rose-100 text-rose-700', sky: 'bg-sky-100 text-sky-800' }[tone]
  return <span className={`px-1.5 py-0.5 rounded font-semibold ${cls}`}>{children}</span>
}

export function ClusterTable({ rows }: { rows: ClusterReportRow[] }) {
  return (
    <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
      <table className="w-full text-sm">
        <thead className="text-xs text-slate-500 bg-slate-50">
          <tr className="text-left">
            <th className="px-3 py-2">Тема</th>
            <th className="px-2 py-2 text-right">Студенти</th>
            <th className="px-2 py-2 text-right" title="знаєте / впізнаєте / ростете / не перевірено / забувається">З · В · Р · Т · Зб</th>
            <th className="px-2 py-2 text-right" title="Частка «знаєте» + «впізнаєте», вирішена одним завданням">Попередньо</th>
            <th className="px-2 py-2 text-right" title="Висновок за твердим зв’язком переважив неправильну відповідь">Суперечності</th>
            <th className="px-2 py-2 text-right" title="Викладач / урок змінив стан, який дав тест">Викладач не погоджується</th>
            <th className="px-2 py-2 text-right" title="Студенти, чий стан теми змінили вправи живих уроків">З вправ</th>
            <th className="px-2 py-2 text-right">Відповіді</th>
            <th className="px-2 py-2 text-right">Правильно</th>
            <th className="px-2 py-2 text-right">Пропущено</th>
            <th className="px-3 py-2 text-right" title="Різні введені відповіді, позначені неправильними — перевірте, чи нема правильних варіантів">Перевірити</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(r => (
            <tr key={r.code}>
              <td className="px-3 py-2">
                <span className="text-slate-400 mr-1.5">{r.code}</span>
                <span className="text-slate-800">{r.name}</span>
              </td>
              <td className="px-2 py-2 text-right tabular-nums">{r.students || '—'}</td>
              <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap text-slate-600">
                <span className="text-emerald-600">{r.knows}</span> · <span className="text-sky-600">{r.passive}</span> · <span className="text-amber-600">{r.border}</span> · <span className="text-slate-400">{r.fog}</span> · <span className="text-rose-600">{r.fading}</span>
              </td>
              <td className="px-2 py-2 text-right tabular-nums">
                <Flag on={(r.provisionalShare ?? 0) >= 0.5 && r.provisional > 0} tone="amber">
                  {r.provisionalShare === null ? '—' : `${Math.round(r.provisionalShare * 100)}%`}
                </Flag>
              </td>
              <td className="px-2 py-2 text-right tabular-nums"><Flag on={r.contradictions > 0} tone="rose">{r.contradictions}</Flag></td>
              <td className="px-2 py-2 text-right tabular-nums"><Flag on={r.tutorDisagree > 0} tone="rose">{r.tutorDisagree}</Flag></td>
              <td className="px-2 py-2 text-right tabular-nums">{r.fromPractice || '—'}</td>
              <td className="px-2 py-2 text-right tabular-nums">{r.answers || '—'}</td>
              <td className="px-2 py-2 text-right tabular-nums">{pct(r.correct, r.answers)}</td>
              <td className="px-2 py-2 text-right tabular-nums">{pct(r.skipped, r.answers)}</td>
              <td className="px-3 py-2 text-right tabular-nums"><Flag on={r.needsReview > 0} tone="sky">{r.needsReview}</Flag></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ItemTable({ rows }: { rows: ItemReportRow[] }) {
  return (
    <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
      <table className="w-full text-sm">
        <thead className="text-xs text-slate-500 bg-slate-50">
          <tr className="text-left">
            <th className="px-3 py-2">Завдання</th>
            <th className="px-2 py-2">Тема</th>
            <th className="px-2 py-2">Тип</th>
            <th className="px-2 py-2 text-right">Відповіді</th>
            <th className="px-2 py-2 text-right">Правильно</th>
            <th className="px-2 py-2 text-right">Неправильно</th>
            <th className="px-2 py-2 text-right">Пропущено</th>
            <th className="px-3 py-2">Введені відповіді, позначені неправильними</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(r => (
            <tr key={r.itemCode} className={r.active ? '' : 'text-slate-400'}>
              <td className="px-3 py-2 font-medium">{r.itemCode}{!r.active && <span className="ml-1 text-xs">(немає в банку)</span>}</td>
              <td className="px-2 py-2">{r.clusterCode}</td>
              <td className="px-2 py-2 text-xs">{r.kind === 'production' ? 'П' : r.kind === 'recognition' ? 'В' : '—'}</td>
              <td className="px-2 py-2 text-right tabular-nums">{r.answers || '—'}</td>
              <td className="px-2 py-2 text-right tabular-nums">{pct(r.correct, r.answers)}</td>
              <td className="px-2 py-2 text-right tabular-nums">{pct(r.wrong, r.answers)}</td>
              <td className="px-2 py-2 text-right tabular-nums">{pct(r.skipped, r.answers)}</td>
              <td className="px-3 py-2">
                {r.wrongTyped.length === 0 ? (
                  <span className="text-slate-300">—</span>
                ) : (
                  <details>
                    <summary className="cursor-pointer text-sky-700">{r.wrongTyped.length} різних</summary>
                    <ul className="mt-1 space-y-0.5">
                      {r.wrongTyped.slice(0, 30).map(w => (
                        <li key={w.text}><span className="font-mono text-slate-700">{w.text}</span> <span className="text-slate-400">×{w.count}</span></li>
                      ))}
                    </ul>
                  </details>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

