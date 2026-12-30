import { Sparkles, Trophy, Users } from 'lucide-react'
import { BackToCabinet } from './back-to-cabinet'

// «Lesson complete!» for students (owner, 2026-12-25: no points — correct
// answers only, stylish). Rows: activities with right / wrong answers;
// team rows: words used. Signed-in students get the way back to the cabinet.

export interface CompleteRow { key: number; label: string; correct: number; total: number }
export interface TeamRow { key: number; label: string; used: number; total: number }

/** «Swipe Battle — Shop Assistant…» → kind + title. */
function splitLabel(label: string): { kind: string | null; title: string } {
  const i = label.indexOf(' — ')
  return i > 0 && i < 30 ? { kind: label.slice(0, i), title: label.slice(i + 3) } : { kind: null, title: label }
}

function tone(ratio: number) {
  if (ratio >= 0.8) return { bar: 'from-emerald-400 to-teal-300', text: 'text-emerald-300' }
  if (ratio >= 0.5) return { bar: 'from-amber-400 to-yellow-300', text: 'text-amber-300' }
  return { bar: 'from-rose-400 to-pink-300', text: 'text-rose-300' }
}

function Ring({ percent }: { percent: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <div className="relative w-36 h-36">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id="lc-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--color-violet-400)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--color-emerald-400)' }} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        <circle
          cx="60" cy="60" r={r} fill="none" stroke="url(#lc-ring)" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black tabular-nums tracking-tight">{percent}%</span>
        <span className="text-[11px] uppercase tracking-widest text-slate-400">correct</span>
      </div>
    </div>
  )
}

export function LessonComplete({ rows, team, student }: { rows: CompleteRow[]; team: TeamRow[]; student: boolean }) {
  const correct = rows.reduce((n, r) => n + r.correct, 0)
  const total = rows.reduce((n, r) => n + r.total, 0)
  const percent = total ? Math.round((correct / total) * 100) : 0
  return (
    <div className="relative w-full max-w-md">
      <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-violet-600/25 blur-3xl" />
      <div className="relative space-y-5">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 ring-1 ring-white/10 px-3 py-1 text-xs font-medium text-violet-200">
            {percent >= 80 ? <Trophy className="w-3.5 h-3.5 text-amber-300" /> : <Sparkles className="w-3.5 h-3.5 text-violet-300" />}
            {percent >= 80 ? 'Great job' : 'Well done'}
          </span>
          <h2 className="text-3xl font-black tracking-tight bg-gradient-to-r from-white via-violet-100 to-violet-300 bg-clip-text text-transparent">Lesson complete!</h2>
        </div>

        {rows.length > 0 && (
          <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 backdrop-blur p-5 space-y-5 shadow-2xl shadow-violet-950/40">
            <div className="flex items-center gap-5">
              <Ring percent={percent} />
              <div>
                <p className="text-3xl font-black tabular-nums">{correct}<span className="text-slate-500 font-bold"> / {total}</span></p>
                <p className="text-sm text-slate-400">correct answers</p>
                <p className="mt-2 text-xs text-slate-500">{rows.length} {rows.length === 1 ? 'exercise' : 'exercises'}</p>
              </div>
            </div>
            <ul className="space-y-3">
              {rows.map(r => {
                const { kind, title } = splitLabel(r.label)
                const ratio = r.total ? r.correct / r.total : 0
                const t = tone(ratio)
                return (
                  <li key={r.key} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        {kind && <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-300/80">{kind}</p>}
                        <p className="text-sm text-slate-200 leading-snug">{title}</p>
                      </div>
                      <span className={`shrink-0 text-sm font-bold tabular-nums ${t.text}`}>{r.correct}/{r.total}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div className={`h-full rounded-full bg-gradient-to-r ${t.bar}`} style={{ width: `${Math.max(ratio * 100, r.correct ? 4 : 0)}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {team.length > 0 && (
          <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5 space-y-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400"><Users className="w-3.5 h-3.5" />Team activities</p>
            {team.map(r => {
              const { kind, title } = splitLabel(r.label)
              return (
                <div key={r.key} className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    {kind && <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-300/80">{kind}</p>}
                    <p className="text-sm text-slate-200 leading-snug">{title}</p>
                  </div>
                  {r.total > 0 && <span className="shrink-0 text-sm font-bold tabular-nums text-emerald-300">{r.used}/{r.total} words</span>}
                </div>
              )
            })}
          </div>
        )}

        {student && <BackToCabinet />}
      </div>
    </div>
  )
}
