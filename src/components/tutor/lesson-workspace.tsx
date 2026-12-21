import { LessonForm } from './lesson-form'
import { loadLessonContext } from '@/lib/tutor/lesson-context'

const LABEL: Record<string, string> = { knows: 'Knows', passive: 'Passive', border: 'Border', fog: 'Not checked', fading: 'Fading' }

/** Lesson form + history of lesson / tutor changes. Caller checks access. */
export async function LessonWorkspace({ studentId }: { studentId: string }) {
  const ctx = await loadLessonContext(studentId)
  if (!ctx) return <p className="text-sm text-slate-500">Map tables not available (apply migration 089).</p>
  const name = new Map<string, string>()
  for (const t of ctx.topics) {
    name.set(t.code, t.name)
    for (const s of t.skills) name.set(s.code, s.canDo)
  }
  return (
    <div className="space-y-4">
      <LessonForm studentId={studentId} topics={ctx.topics} />
      {ctx.history.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">Changes after lessons</h3>
          <ul className="divide-y divide-slate-100 text-sm">
            {ctx.history.map((h, i) => (
              <li key={i} className="py-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                <span className="text-xs text-slate-400 w-32">{new Date(h.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                <span className={h.scope === 'cluster' ? 'font-medium' : ''}>
                  <span className="text-xs text-slate-400">{h.scope === 'cluster' ? 'Topic' : 'Skill'}</span> {name.get(h.code) ?? h.code}
                </span>
                <span className="text-slate-600">{h.prevState ? `${LABEL[h.prevState]} → ` : ''}<b>{LABEL[h.state]}</b></span>
                <span className="text-xs text-slate-400">{h.source}{h.by ? ` · ${h.by}` : ''}</span>
                {h.note && <span className="w-full text-xs text-slate-500 italic pl-32">{h.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
