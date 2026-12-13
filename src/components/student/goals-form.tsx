'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Briefcase, Globe2, FileCheck2, Plane, BookOpen, Users, Clapperboard, Sparkles, PenLine, Check, type LucideIcon,
} from 'lucide-react'
import { updateStudentGoals } from '@/lib/actions/students'
import { GOALS, GOAL_LABELS, GOAL_NOTE_MAX, type Goal } from '@/lib/auth/roles'

const GOAL_ICONS: Record<Goal, LucideIcon> = {
  job: Briefcase,
  relocation: Globe2,
  exam: FileCheck2,
  travel: Plane,
  study: BookOpen,
  people: Users,
  content: Clapperboard,
  self: Sparkles,
  other: PenLine,
}

interface Props {
  initialGoals: Goal[]
  initialNote: string | null
  /** Where to go after saving or skipping. */
  next: string
  /** First time (right after registration) vs editing from the cabinet. */
  firstTime: boolean
}

export function GoalsForm({ initialGoals, initialNote, next, firstTime }: Props) {
  const router = useRouter()
  const [goals, setGoals] = useState<Goal[]>(initialGoals)
  const [note, setNote] = useState(initialNote ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function toggle(g: Goal) {
    setGoals(prev => (prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]))
  }

  async function save() {
    setSaving(true)
    setError('')
    const res = await updateStudentGoals(goals, note)
    if (res.error) {
      setError(res.error)
      setSaving(false)
      return
    }
    router.push(next)
    router.refresh()
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {GOALS.map(g => {
          const on = goals.includes(g)
          const Icon = GOAL_ICONS[g]
          return (
            <button
              key={g}
              type="button"
              onClick={() => toggle(g)}
              aria-pressed={on}
              className={`relative flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left text-sm font-medium transition-all ${
                on
                  ? 'border-violet-500 bg-violet-50 text-violet-800 shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50/40'
              }`}
            >
              <Icon className={`w-5 h-5 ${on ? 'text-violet-600' : 'text-slate-400'}`} />
              <span className="leading-snug">{GOAL_LABELS[g]}</span>
              {on && (
                <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </button>
          )
        })}
      </div>

      {goals.includes('other') && (
        <input
          type="text"
          maxLength={GOAL_NOTE_MAX}
          autoFocus
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Ваш варіант"
          aria-label="Ваш варіант"
          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
        />
      )}

      {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

      <div className="space-y-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="w-full py-3.5 px-6 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors"
        >
          {saving ? 'Зберігаємо…' : firstTime ? 'Далі →' : 'Зберегти'}
        </button>
        {firstTime && (
          <button
            type="button"
            onClick={() => { router.push(next); router.refresh() }}
            disabled={saving}
            className="w-full py-2.5 text-sm text-slate-500 hover:text-slate-800"
          >
            Пропустити
          </button>
        )}
      </div>
    </div>
  )
}
