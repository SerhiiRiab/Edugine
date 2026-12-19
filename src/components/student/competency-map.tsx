import { Check, ChevronDown, CloudFog, Eye, Flag, TrendingDown, Target } from 'lucide-react'
import { shownNode, shownState, STATE_TEXT, SHOWN_ORDER, type ShownState } from '@/lib/map/palette'
import type { MapClusterView, StudentMap } from '@/lib/map/student-map'

// Student-facing competency map (Ukrainian). Server component: no client JS,
// clusters open with <details>.

// Words from lib/map/palette.ts; the same colours as the star map.
const T = (st: ShownState) => ({ label: STATE_TEXT[st].label, short: STATE_TEXT[st].label, hint: STATE_TEXT[st].hint })
export const STATE_META: Record<ShownState, { label: string; short: string; hint: string; dot: string; chip: string; Icon: typeof Check }> = {
  knows:   { ...T('knows'), dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: Check },
  likely:  { ...T('likely'), dot: 'bg-emerald-200 ring-1 ring-emerald-500', chip: 'bg-emerald-50/60 text-emerald-700 border-dashed border-emerald-300', Icon: Check },
  passive: { ...T('passive'), dot: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700 border-sky-200', Icon: Eye },
  border:  { ...T('border'), dot: 'bg-amber-400', chip: 'bg-amber-50 text-amber-700 border-amber-200', Icon: Flag },
  fog:     { ...T('fog'), dot: 'bg-slate-300', chip: 'bg-slate-50 text-slate-500 border-slate-200', Icon: CloudFog },
  fading:  { ...T('fading'), dot: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 border-rose-200', Icon: TrendingDown },
}

const GROUPS: { title: string; note?: string; match: (c: MapClusterView) => boolean }[] = [
  { title: 'Граматика', match: c => c.code.startsWith('G') },
  { title: 'Лексика', match: c => c.code.startsWith('L') },
  { title: 'Читання', match: c => c.code.startsWith('R') },
  { title: 'Мовлення', note: 'Тест цього не перевіряє — подивимося разом на пробному уроці.', match: c => c.checkMethod === 'speaking' && !c.code.startsWith('W') },
  { title: 'Письмо', note: 'Тест цього не перевіряє — оцінить викладач.', match: c => c.code.startsWith('W') },
]

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function MapLegend() {
  return (
    <ul className="flex flex-wrap gap-2 text-xs">
      {SHOWN_ORDER.map(s => {
        const m = STATE_META[s]
        return (
          <li key={s} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${m.chip}`} title={m.hint}>
            <span className={`w-2 h-2 rounded-full ${m.dot}`} />
            <span className="font-semibold">{m.label}</span>
            <span className="opacity-70 hidden sm:inline">— {m.hint}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function NextSteps({ steps }: { steps: StudentMap['steps'] }) {
  if (steps.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Поки що немає явного наступного кроку: або все, що перевіряв тест, ви вже знаєте, або карта ще в тумані.
        На пробному уроці підберемо, з чого почати.
      </p>
    )
  }
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={s.code} className="flex gap-3 items-start p-4 rounded-2xl border border-amber-200 bg-amber-50/60">
          <span className="w-7 h-7 shrink-0 rounded-full bg-amber-500 text-white font-bold text-sm flex items-center justify-center">{i + 1}</span>
          <div className="min-w-0">
            <p className="font-semibold text-slate-800">
              {s.kind === 'passive' ? 'Почати вживати: ' : ''}{s.kind === 'passive' ? s.skill : capitalize(s.skill)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{s.name}</span>
              {s.forGoal && (
                <span className="inline-flex items-center gap-1 text-violet-700 font-medium">
                  <Target className="w-3 h-3" /> для вашої мети
                </span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}

function ClusterRow({ c }: { c: MapClusterView }) {
  const speakingUntested = c.checkMethod === 'speaking' && c.state === 'fog'
  const m = STATE_META[shownState(c.state, c.provisional)]
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white open:shadow-sm">
      <summary className="list-none cursor-pointer flex items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className={`w-3 h-3 shrink-0 rounded-full ${m.dot}`} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium text-slate-800 truncate sm:whitespace-normal">{c.name}</span>
          <span className="block text-xs text-slate-400">{c.level}</span>
        </span>
        <span className={`shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${m.chip}`}>
          <m.Icon className="w-3 h-3" />
          {speakingUntested ? 'На уроці' : m.short}
          {c.provisional && c.state !== 'knows' && <span className="font-normal opacity-75">· попередньо</span>}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4 pt-1 space-y-3">
        <p className="text-sm text-slate-600">
          Уміння: {c.skill}.
          {c.levelGuess ? ' Тест цю тему не перевіряє: висновок за вашим рівнем, уточнимо на уроці.' : c.provisional && ' Висновок за одним завданням, уточнимо на уроці.'}
        </p>
        {c.nodes.length > 0 && (
          <ul className="space-y-1.5">
            {c.nodes.map(n => (
              <li key={n.code} className="flex items-start gap-2 text-sm text-slate-700">
                <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${STATE_META[shownNode(n, c.provisional)].dot}`} title={STATE_META[shownNode(n, c.provisional)].label} />
                <span>{n.canDo}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

export function CompetencyMap({ map }: { map: StudentMap }) {
  return (
    <div className="space-y-8">
      {GROUPS.map(g => {
        const list = map.clusters.filter(g.match)
        if (list.length === 0) return null
        return (
          <section key={g.title} className="space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{g.title}</h2>
            {g.note && <p className="text-xs text-slate-400">{g.note}</p>}
            <div className="space-y-2">
              {list.map(c => <ClusterRow key={c.code} c={c} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** Small strip of coloured squares, one per cluster — for the cabinet card. */
export function MapStrip({ map }: { map: StudentMap }) {
  const counts = (['knows', 'passive', 'border', 'fog', 'fading'] as const)
    .map(s => [s, map.clusters.filter(c => c.state === s).length] as const)
    .filter(([, n]) => n > 0)
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {map.clusters.map(c => (
          <span key={c.code} className={`w-4 h-4 rounded ${STATE_META[shownState(c.state, c.provisional)].dot}`} title={`${c.name}: ${STATE_META[shownState(c.state, c.provisional)].label}`} />
        ))}
      </div>
      <p className="text-xs text-slate-500 flex flex-wrap gap-x-3">
        {counts.map(([s, n]) => <span key={s}>{STATE_META[s].label}: {n}</span>)}
      </p>
    </div>
  )
}
