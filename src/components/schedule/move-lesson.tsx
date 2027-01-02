'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock, Undo2 } from 'lucide-react'
import { setLessonMoved } from '@/lib/actions/schedule'

// «Перенесено» for one timetable lesson (owner, 2026-12-25): this time the
// lesson won't happen; the timetable goes on as usual, no new date. A lesson
// to make up for it = a one-off lesson in the schedule.

const T = {
  en: { confirm: 'Mark this lesson as moved? It won’t take place this time; the schedule goes on as usual.', undo: 'Not moved', move: 'Moved' },
  uk: { confirm: 'Позначити урок перенесеним? Цього разу він не відбудеться; розклад іде як завжди.', undo: 'Не перенесено', move: 'Перенесено' },
}

export function MoveLesson({ slotId, date, moved, lang = 'en' }: { slotId: string; date: string; moved: boolean; lang?: 'en' | 'uk' }) {
  const t = T[lang]
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, run] = useTransition()
  const toggle = () => {
    if (!moved && !window.confirm(t.confirm)) return
    setError(null)
    run(async () => { const r = await setLessonMoved(slotId, date, !moved); if (r.ok) router.refresh(); else setError(r.error) })
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={toggle} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50">
        {moved ? <><Undo2 className="w-3.5 h-3.5" />{t.undo}</> : <><CalendarClock className="w-3.5 h-3.5" />{t.move}</>}
      </button>
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </span>
  )
}
