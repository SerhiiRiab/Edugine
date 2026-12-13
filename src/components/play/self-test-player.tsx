'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { FillTheGapPlayerPanel } from '@/lib/mechanics/fill-the-gap/PlayerComponent'
import { WordChoicePlayerPanel } from '@/lib/mechanics/word-choice/PlayerComponent'
import { CorrectTheMistakePlayerPanel } from '@/lib/mechanics/correct-the-mistake/PlayerComponent'
import type { CorrectTheMistakeIndividualState } from '@/lib/mechanics/correct-the-mistake/types'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { recordItemResponse, advanceSelfTest, finishSelfTest } from '@/lib/actions/self-test'
import { RECORDED_MECHANICS, type ItemAnswer } from '@/lib/self-test/grading'

// Self-paced test runner (no host). Used by /play/[code] for sessions with a
// student_id instead of PlayerView, so live, host-driven lessons are not
// touched. Only the mechanics whose answers are recorded item by item are
// playable here; any other activity in such a lesson is skipped.

export interface SelfTestItem {
  id: string
  sentence?: string
  blanks?: Array<{ answer?: string; options?: string[]; correctIndex?: number }>
  incorrect?: string
  correct?: string
}

export interface SelfTestActivity {
  mechanic_id: string
  items: SelfTestItem[]
}

interface Props {
  sessionId: string
  title: string
  activities: SelfTestActivity[]
  startIndex: number
  participantId: string
  nickname: string
  /** Items already answered in this session — skipped on resume. */
  answeredItemIds: string[]
}

type Phase = 'playing' | 'between' | 'finishing'

const NO_CHANNEL: { current: RealtimeChannel | null } = { current: null }

export function SelfTestPlayer({ sessionId, title, activities, startIndex, participantId, nickname, answeredItemIds }: Props) {
  const router = useRouter()
  const [index, setIndex] = useState(Math.min(startIndex, Math.max(activities.length - 1, 0)))
  const [phase, setPhase] = useState<Phase>('playing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ctmState, setCtmState] = useState<CorrectTheMistakeIndividualState>({ currentIndex: 0, phase: 'playing' })

  // Mechanic panels read the nickname from here (same key PlayerView uses).
  useEffect(() => {
    try { localStorage.setItem(`participant_${sessionId}`, JSON.stringify({ id: participantId, nickname })) } catch { /* ignore */ }
  }, [sessionId, participantId, nickname])

  // Resume: drop items answered before this page load. Fixed at mount so a
  // panel's item list never shifts while it is being played.
  const answeredAtMount = useRef(new Set(answeredItemIds))
  const activity = activities[index]
  const items = useMemo(
    () => (activity?.items ?? []).filter(i => !answeredAtMount.current.has(i.id)),
    [activity],
  )
  const playable = !!activity && RECORDED_MECHANICS.has(activity.mechanic_id)
  const isLast = index >= activities.length - 1

  // Nothing left to do in this activity (all answered, or not playable alone).
  useEffect(() => {
    if (phase === 'playing' && (!playable || items.length === 0)) setPhase('between')
  }, [phase, playable, items.length])

  useEffect(() => { setCtmState({ currentIndex: 0, phase: 'playing' }) }, [index])

  function save(itemId: string, answer: ItemAnswer) {
    // Fire and forget, one retry — the student is never blocked on the network.
    recordItemResponse(sessionId, itemId, answer)
      .then(r => r.ok ? r : new Promise<{ ok: boolean }>(res => setTimeout(() => recordItemResponse(sessionId, itemId, answer).then(res), 2000)))
      .then(r => { if (!r.ok) console.error('[self-test] answer not saved', itemId) })
      .catch(e => console.error('[self-test] answer not saved', itemId, e))
  }

  async function next() {
    setBusy(true)
    setError('')
    const res = await advanceSelfTest(sessionId, index + 1)
    setBusy(false)
    if (!res.ok) { setError('Не вдалося перейти далі. Перевірте інтернет і спробуйте ще раз.'); return }
    setIndex(index + 1)
    setPhase('playing')
  }

  async function finish() {
    setBusy(true)
    setError('')
    setPhase('finishing')
    const res = await finishSelfTest(sessionId)
    if (!res.ok) {
      setBusy(false)
      setPhase('between')
      setError('Не вдалося завершити тест. Перевірте інтернет і спробуйте ще раз.')
      return
    }
    router.push('/student?test=done')
    router.refresh()
  }

  const common = {
    sessionId,
    activityIndex: index,
    participantId,
    nickname,
    channelRef: NO_CHANNEL,
    isLesson: true,
    hostEnded: false,
    accumulatedScore: 0,
    totalActivities: activities.length,
    onComplete: () => setPhase('between'),
  }

  return (
    <main className="min-h-screen bg-slate-900 text-white flex flex-col">
      <header className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <span className="font-semibold truncate">{title}</span>
      </header>

      {phase === 'playing' && playable && items.length > 0 && (
        <div key={index} className="flex-1 flex flex-col">
          {activity.mechanic_id === 'fill_the_gap' && (
            <FillTheGapPlayerPanel
              {...common}
              items={items.map(i => ({
                id: i.id,
                sentence: i.sentence ?? '',
                blanks: (i.blanks ?? []).map(b => ({ answer: b.answer ?? '', ...(b.options?.length ? { options: b.options } : {}) })),
              }))}
              onItemAnswer={(itemId, blanks) => save(itemId, { mechanic: 'fill_the_gap', blanks })}
            />
          )}
          {activity.mechanic_id === 'word_choice' && (
            <WordChoicePlayerPanel
              {...common}
              items={items.map(i => ({
                id: i.id,
                sentence: i.sentence ?? '',
                blanks: (i.blanks ?? []).map(b => ({ options: b.options ?? [], correctIndex: b.correctIndex ?? 0 })),
              }))}
              onItemAnswer={(itemId, selections) => save(itemId, { mechanic: 'word_choice', selections })}
            />
          )}
          {activity.mechanic_id === 'correct_the_mistake' && (
            <CorrectTheMistakePlayerPanel
              {...common}
              items={items.map(i => ({ id: i.id, incorrect: i.incorrect ?? '', correct: i.correct ?? '' }))}
              individualState={ctmState}
              onItemAnswer={(itemId, text) => save(itemId, { mechanic: 'correct_the_mistake', text })}
              onSelfNext={() => setCtmState(s => (
                s.currentIndex + 1 >= items.length ? { ...s, phase: 'done' } : { ...s, currentIndex: s.currentIndex + 1 }
              ))}
            />
          )}
        </div>
      )}

      {(phase === 'between' || phase === 'finishing') && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-5 w-full max-w-sm">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 inline" />
            <h2 className="text-2xl font-bold">{isLast ? 'Останню частину завершено' : 'Частину завершено'}</h2>
            <div className="flex gap-2 justify-center">
              {activities.map((_, i) => (
                <div key={i} className={`w-3 h-3 rounded-full ${i <= index ? 'bg-emerald-500' : 'bg-slate-700'}`} />
              ))}
            </div>
            {error && <p className="text-sm text-red-300 bg-red-900/30 rounded-lg px-3 py-2">{error}</p>}
            {isLast ? (
              <button
                onClick={finish}
                disabled={busy}
                className="w-full py-3.5 rounded-2xl font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Завершити тест
              </button>
            ) : (
              <button
                onClick={next}
                disabled={busy}
                className="w-full py-3.5 rounded-2xl font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Далі →
              </button>
            )}
            <p className="text-xs text-slate-500">Відповіді зберігаються одразу — можна закрити сторінку і продовжити пізніше.</p>
          </div>
        </div>
      )}
    </main>
  )
}
