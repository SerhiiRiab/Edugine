import type { ReviewActivity } from '@/lib/homework/server'

// The finished homework item by item (Ukrainian labels: the student and staff see the same).
export function HomeworkReview({ activities }: { activities: ReviewActivity[] }) {
  return (
    <div className="space-y-4">
      {activities.map((a, i) => (
        <section key={i} className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold text-slate-800 mb-2">{a.title}</h3>
          <ol className="space-y-2">
            {a.items.map((it, j) => (
              <li key={j} className={`rounded-xl px-3 py-2 text-sm ${it.ok === true ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                <p className="text-slate-700">{j + 1}. {it.prompt}</p>
                <p className={it.ok === true ? 'text-emerald-700' : 'text-rose-700'}>
                  {it.ok === true ? '✓ ' : it.ok === null ? '— ' : '✗ '}Ваша відповідь: {it.given}
                </p>
                {it.ok !== true && <p className="text-slate-700">Правильно: <b>{it.correct}</b></p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
