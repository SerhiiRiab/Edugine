'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, ChevronDown, ChevronUp, FileText, Loader2 } from 'lucide-react'
import { recordItemResponse, advanceSelfTest, finishSelfTest } from '@/lib/actions/self-test'
import type { ItemAnswer } from '@/lib/self-test/grading'
import type { SelfTestActivity, SelfTestItem, SelfTestText } from '@/lib/self-test/safe-items'
import { ReadingPaper } from '@/lib/mechanics/content-block/reading-text'

// Self-paced test runner (no host), used by /play/[code] for sessions with a
// student_id. It is a diagnostic, not a lesson: the student sees no right or
// wrong, no score and no correct answer — the browser doesn't even have them.
// Every answer goes to the server, which grades and stores it. «Не знаю» (or
// "?", or nothing) is stored as a skip, which the map reads differently from a
// mistake.
//
// Content blocks get their own screen. A text that comes later in the lesson
// (a reading passage) also stays open above the questions that follow it;
// the first activity is taken to be the introduction and isn't repeated.

interface Props {
  sessionId: string
  title: string
  activities: SelfTestActivity[]
  startIndex: number
  /** Items already answered in this session — skipped on resume. */
  answeredItemIds: string[]
}

const NOOP_INPUT = {
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'none',
  spellCheck: false,
} as const

const INSTRUCTIONS: Record<string, string> = {
  fill_the_gap: 'Впишіть пропущене. У дужках — підказка.',
  word_choice: 'Оберіть правильний варіант.',
  correct_the_mistake: 'У реченні є помилка. Виправте її прямо в реченні.',
}

export function SelfTestPlayer({ sessionId, title, activities, startIndex, answeredItemIds }: Props) {
  const router = useRouter()
  const [index, setIndex] = useState(Math.min(Math.max(startIndex, 0), Math.max(activities.length - 1, 0)))
  const [pos, setPos] = useState(0)
  const [done, setDone] = useState(activities.length === 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [answeredNow, setAnsweredNow] = useState(0)

  // Resume: items answered before this page load are dropped. Fixed at
  // mount so an activity's list never shifts while it is being played.
  const answeredAtMount = useRef(new Set(answeredItemIds))
  const remaining = useMemo(
    () => activities.map(a => a.kind === 'items' ? a.items.filter(i => !answeredAtMount.current.has(i.id)) : []),
    [activities],
  )
  const totalItems = useMemo(
    () => activities.reduce((n, a) => n + (a.kind === 'items' ? a.items.length : 0), 0),
    [activities],
  )
  const answeredCount = Math.min(totalItems, answeredAtMount.current.size + answeredNow)

  const activity = activities[index]
  const isEmptyHere = !!activity && (activity.kind === 'skip'
    || (activity.kind === 'items' && remaining[index].length === 0)
    || (activity.kind === 'content' && activity.texts.length === 0))

  // A reading text stays above the questions that follow it.
  const context = useMemo<SelfTestText[] | null>(() => {
    if (!activity || activity.kind !== 'items') return null
    for (let j = index - 1; j >= 0; j--) {
      const a = activities[j]
      if (a.kind === 'content') return j > 0 && a.texts.length > 0 ? a.texts : null
    }
    return null
  }, [activities, activity, index])

  /** Move the server and the screen to the next activity that has something to do. */
  async function advance() {
    setBusy(true)
    setError('')
    let i = index
    while (true) {
      if (i >= activities.length - 1) { setDone(true); break }
      const res = await advanceSelfTest(sessionId, i + 1)
      if (!res.ok) {
        setError('Не вдалося перейти далі. Перевірте інтернет і спробуйте ще раз.')
        setIndex(i)
        break
      }
      i += 1
      const a = activities[i]
      const empty = a.kind === 'skip'
        || (a.kind === 'items' && remaining[i].length === 0)
        || (a.kind === 'content' && a.texts.length === 0)
      if (!empty) { setIndex(i); setPos(0); break }
    }
    setBusy(false)
  }

  // Resuming on an activity with nothing left (or not playable): move on.
  const autoAdvanced = useRef(false)
  useEffect(() => {
    if (!done && isEmptyHere && !autoAdvanced.current) {
      autoAdvanced.current = true
      void advance()
    }
    if (!isEmptyHere) autoAdvanced.current = false
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, isEmptyHere, index])

  function save(itemId: string, answer: ItemAnswer) {
    // Fire and forget, one retry — the student is never blocked on the network.
    recordItemResponse(sessionId, itemId, answer)
      .then(r => r.ok ? r : new Promise<{ ok: boolean }>(res => setTimeout(() => recordItemResponse(sessionId, itemId, answer).then(res), 2000)))
      .then(r => { if (!r.ok) console.error('[self-test] answer not saved', itemId) })
      .catch(e => console.error('[self-test] answer not saved', itemId, e))
  }

  function submit(item: SelfTestItem, answer: ItemAnswer) {
    save(item.id, answer)
    setAnsweredNow(n => n + 1)
    if (pos + 1 < remaining[index].length) setPos(pos + 1)
    else void advance()
  }

  async function finish() {
    setBusy(true)
    setError('')
    const res = await finishSelfTest(sessionId)
    if (!res.ok) {
      setBusy(false)
      setError('Не вдалося завершити тест. Перевірте інтернет і спробуйте ще раз.')
      return
    }
    router.push('/student?test=done')
    router.refresh()
  }

  const item = activity?.kind === 'items' ? remaining[index][pos] : undefined
  const percent = totalItems > 0 ? Math.round((answeredCount / totalItems) * 100) : 0

  return (
    <main className="min-h-screen bg-slate-900 text-white flex flex-col">
      <header className="px-4 pt-3 pb-2 border-b border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold truncate">{title}</span>
          {totalItems > 0 && <span className="text-xs text-slate-400 tabular-nums shrink-0">{answeredCount} / {totalItems}</span>}
        </div>
        {totalItems > 0 && (
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-violet-500 transition-all" style={{ width: `${percent}%` }} />
          </div>
        )}
      </header>

      <div className="flex-1 w-full max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
        {error && <p className="text-sm text-red-300 bg-red-900/30 rounded-lg px-3 py-2">{error}</p>}

        {done ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-5 w-full max-w-sm">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 inline" />
              <h2 className="text-2xl font-bold">Усі завдання пройдено</h2>
              <p className="text-slate-400 text-sm">Натисніть «Завершити тест», щоб зберегти результат.</p>
              <PrimaryButton onClick={finish} busy={busy}>Завершити тест</PrimaryButton>
            </div>
          </div>
        ) : !activity || isEmptyHere ? (
          <div className="flex-1 flex items-center justify-center">
            {busy ? <Loader2 className="w-6 h-6 animate-spin text-slate-500" /> : error && <PrimaryButton onClick={advance} busy={busy}>Спробувати ще раз</PrimaryButton>}
          </div>
        ) : activity.kind === 'content' ? (
          <>
            <div className="space-y-4">
              {activity.texts.map((t, i) => <ReadingPaper key={i} text={t.text} markdown={t.markdown} />)}
            </div>
            <PrimaryButton onClick={advance} busy={busy}>Далі →</PrimaryButton>
          </>
        ) : item ? (
          <>
            {context && <ContextText key={index} texts={context} />}
            <p className="text-sm text-slate-400">{INSTRUCTIONS[activity.mechanic_id]}</p>
            <ItemCard key={item.id} mechanicId={activity.mechanic_id} item={item} busy={busy} onSubmit={a => submit(item, a)} />
          </>
        ) : null}

        {!done && (
          <p className="text-xs text-slate-500 text-center mt-auto pt-4">
            Тут немає оцінок. Не знаєте — натисніть «Не знаю» або напишіть «?». Відповіді зберігаються одразу — можна закрити сторінку і продовжити пізніше.
          </p>
        )}
      </div>
    </main>
  )
}

// ── Pieces ───────────────────────────────────────────────────────────────────

function PrimaryButton({ onClick, busy, children }: { onClick: () => void; busy: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="w-full py-3.5 rounded-2xl font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 inline-flex items-center justify-center gap-2"
    >
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  )
}

function ContextText({ texts }: { texts: SelfTestText[] }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-800/60">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-slate-300"
      >
        <span className="inline-flex items-center gap-2"><FileText className="w-4 h-4" /> Текст</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <div className="px-3 pb-3 max-h-[45vh] overflow-y-auto space-y-3">
          {texts.map((t, i) => <ReadingPaper key={i} text={t.text} markdown={t.markdown} size={0} />)}
        </div>
      )}
    </div>
  )
}

function ItemCard({ mechanicId, item, busy, onSubmit }: {
  mechanicId: string
  item: SelfTestItem
  busy: boolean
  onSubmit: (answer: ItemAnswer) => void
}) {
  const blankCount = item.blanks?.length ?? 0
  const [texts, setTexts] = useState<string[]>(() => Array(blankCount).fill(''))
  const [picks, setPicks] = useState<Array<number | null>>(() => Array(blankCount).fill(null))
  const [fixed, setFixed] = useState(item.incorrect ?? '')

  function answer(skip: boolean): ItemAnswer {
    switch (mechanicId) {
      case 'fill_the_gap':
        return { mechanic: 'fill_the_gap', blanks: skip ? texts.map(() => null) : texts.map(t => t.trim() || null) }
      case 'word_choice':
        return { mechanic: 'word_choice', selections: skip ? picks.map(() => null) : picks }
      default:
        return { mechanic: 'correct_the_mistake', text: skip ? '' : fixed }
    }
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !busy) { e.preventDefault(); onSubmit(answer(false)) }
  }

  const parts = (item.sentence ?? '').split('___')

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-slate-800 border border-slate-700 px-5 py-6 text-lg leading-relaxed">
        {mechanicId === 'correct_the_mistake' ? (
          <div className="space-y-3">
            <p className="text-slate-300">{item.incorrect}</p>
            <input
              {...NOOP_INPUT}
              value={fixed}
              onChange={e => setFixed(e.target.value)}
              onKeyDown={onEnter}
              maxLength={1000}
              aria-label="Виправлене речення"
              className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none px-3 py-2.5 text-base text-white"
            />
          </div>
        ) : (
          <p>
            {parts.map((part, i) => (
              <Fragment key={i}>
                {part}
                {i < parts.length - 1 && (
                  mechanicId === 'word_choice' ? (
                    <span className={`inline-block min-w-[4rem] mx-1 px-2 border-b-2 text-center ${picks[i] !== null ? 'border-violet-400 text-violet-200' : 'border-slate-500 text-slate-500'}`}>
                      {picks[i] !== null ? item.blanks?.[i]?.choices?.find(c => c.index === picks[i])?.text : (blankCount > 1 ? i + 1 : '…')}
                    </span>
                  ) : item.blanks?.[i]?.options ? (
                    <select
                      value={texts[i]}
                      onChange={e => setTexts(t => t.map((v, j) => j === i ? e.target.value : v))}
                      aria-label={`Пропуск ${i + 1}`}
                      className="mx-1 rounded-lg bg-slate-900 border border-slate-600 px-2 py-1 text-base"
                    >
                      <option value="">—</option>
                      {item.blanks[i].options!.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input
                      {...NOOP_INPUT}
                      value={texts[i]}
                      onChange={e => setTexts(t => t.map((v, j) => j === i ? e.target.value : v))}
                      onKeyDown={onEnter}
                      maxLength={200}
                      autoFocus={i === 0}
                      aria-label={`Пропуск ${i + 1}`}
                      style={{ width: `${Math.max(6, texts[i].length + 2)}ch` }}
                      className="mx-1 max-w-full rounded-lg bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none px-2 py-1 text-base text-white"
                    />
                  )
                )}
              </Fragment>
            ))}
          </p>
        )}
      </div>

      {mechanicId === 'word_choice' && item.blanks?.map((b, i) => (
        <div key={i} className="space-y-2">
          {blankCount > 1 && <p className="text-xs text-slate-400">Пропуск {i + 1}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {(b.choices ?? []).map(c => (
              <button
                key={c.index}
                type="button"
                onClick={() => setPicks(p => p.map((v, j) => j === i ? c.index : v))}
                className={`text-left rounded-xl border-2 px-4 py-3 text-base transition-colors ${
                  picks[i] === c.index ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-slate-700 bg-slate-800 hover:border-slate-500 text-slate-200'
                }`}
              >
                {c.text}
              </button>
            ))}
          </div>
        </div>
      ))}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => onSubmit(answer(true))}
          disabled={busy}
          className="flex-1 py-3.5 rounded-2xl font-semibold border border-slate-600 text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          Не знаю
        </button>
        <button
          type="button"
          onClick={() => onSubmit(answer(false))}
          disabled={busy}
          className="flex-[2] py-3.5 rounded-2xl font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50"
        >
          Далі →
        </button>
      </div>
    </div>
  )
}
