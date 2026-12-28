'use client'

import { useState } from 'react'
import type { ReviewActivity } from '@/lib/homework/server'

// The finished homework item by item (Ukrainian labels: the student and staff
// see the same). Owner, 2026-12-28: a score per activity and «Лише помилки».
export function HomeworkReview({ activities }: { activities: ReviewActivity[] }) {
  const mistakes = activities.reduce((n, a) => n + a.items.filter(i => i.ok !== true).length, 0)
  const [onlyMistakes, setOnlyMistakes] = useState(false)
  const shown = onlyMistakes ? activities.filter(a => a.items.some(i => i.ok !== true)) : activities
  return (
    <div className="space-y-4">
      {mistakes > 0 && (
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm">
          {([['Усі', false], [`Лише помилки (${mistakes})`, true]] as const).map(([label, v]) => (
            <button key={label} type="button" onClick={() => setOnlyMistakes(v)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${onlyMistakes === v ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {shown.map(a => {
        const items = a.items.map((it, j) => ({ it, j })).filter(x => !onlyMistakes || x.it.ok !== true)
        const all = a.correct === a.items.length
        return (
          <section key={a.position} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="font-semibold text-slate-800">{a.title}</h3>
              <span className={`text-xs font-semibold rounded-full px-2.5 py-1 tabular-nums shrink-0 ${all ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                {all ? '✓ ' : ''}{a.correct} з {a.items.length}
              </span>
            </div>
            <ol className="space-y-2">
              {items.map(({ it, j }) => (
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
        )
      })}
      {onlyMistakes && shown.length === 0 && <p className="text-sm text-slate-500">Помилок немає.</p>}
    </div>
  )
}
