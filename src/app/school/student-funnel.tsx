import type { FunnelStep } from '@/lib/analytics/student-funnel'

/** Horizontal bars, % of the first step and of the previous one. */
export function StudentFunnel({ steps }: { steps: FunnelStep[] }) {
  const top = Math.max(1, ...steps.map(s => s.count))
  return (
    <ol className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].count : null
        const ofPrev = prev ? Math.round((s.count / prev) * 100) : null
        return (
          <li key={s.key} className="grid grid-cols-[180px_1fr_110px] items-center gap-3 text-sm">
            <span className="text-slate-700">{s.label}</span>
            <span className="h-6 bg-slate-100 rounded-md overflow-hidden">
              <span className="block h-full bg-brand-500 rounded-md" style={{ width: `${(s.count / top) * 100}%` }} />
            </span>
            <span className="text-right tabular-nums">
              <span className="font-semibold text-slate-800">{s.count}</span>
              {ofPrev !== null && <span className="text-xs text-slate-400 ml-1.5">{ofPrev}% від попер.</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
