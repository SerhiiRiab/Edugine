'use client'

import { WatchAgain } from '@/components/play/watch-again'
import { AudioPlayButton } from '@/components/play/audio-play-button'
import { bindAudioUnlock } from '@/lib/sound/spin-sounds'
import { playFinish } from '@/lib/sound/feedback'
import { GapSentence } from '@/lib/mechanics/word-formation/gap-sentence'
import { ChatView } from '@/lib/mechanics/complete-chat/chat-view'
import { LabelPicture } from '@/lib/mechanics/label-it/picture'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, ChevronDown, ChevronUp, FileText, ListChecks, Loader2, Pause } from 'lucide-react'
import { recordItemResponse, advanceSelfTest, finishSelfTest, nextAdaptiveStep, openHomeworkActivity } from '@/lib/actions/self-test'
import { finishHomework } from '@/lib/actions/homework'
import type { AdaptiveStep } from '@/lib/self-test/adaptive'
import type { ItemAnswer } from '@/lib/self-test/grading'
import type { SelfTestActivity, SelfTestItem, SelfTestText } from '@/lib/self-test/safe-items'
import { ReadingPaper } from '@/lib/mechanics/content-block/reading-text'
import { MatchCard } from './self-test-match'
import { PlayerThemeToggle } from './player-theme-toggle'
import { useLessonTheme } from '@/lib/play/lesson-theme'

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
  /** Homework (137): Finish saves the homework and opens its result page. */
  homeworkId?: string
  /** Homework: the activities' names, for the «Вправи» menu. */
  activityTitles?: string[]
  /** Homework attempt (156; 1 = the first). */
  attempt?: number
  /** «Watch again» video per activity (`config.videoUrl`, activity-video.ts). */
  activityVideos?: (string | null)[]
}

const NOOP_INPUT = {
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'none',
  spellCheck: false,
} as const

const INSTRUCTIONS: Record<string, string> = {
  fill_the_gap: 'Впишіть пропущене.',
  word_choice: 'Оберіть правильний варіант.',
  correct_the_mistake: 'У реченні є помилка. Виправте її прямо в реченні.',
  sentence_builder: 'Складіть речення з плиток. Деякі плитки зайві.',
  find_the_mistake: 'Торкніться слова з помилкою. Якщо помилка у двох словах (наприклад, am taking), торкніться будь-якого з них.',
  speed_match: 'З\u2019єднайте кожне слово з його значенням.',
  true_false: 'Правда чи неправда?',
  listen_type: 'Прослухайте й запишіть, що почули.',
  odd_one_out: 'Яке слово зайве? Торкніться його.',
  word_formation: 'Утворіть від слова великими літерами потрібну форму й впишіть її.',
  rephrase: 'Допишіть друге речення, щоб воно означало те саме, що перше. Використайте слово великими літерами, не змінюючи його.',
  complete_chat: 'Прочитайте переписку й оберіть найкращу наступну відповідь.',
  dialogue_path: 'Ви в розмові. Оберіть, що ви відповісте — найприродніше й найввічливіше.',
  label_it: 'Оберіть слово для номера, що блимає на картинці.',
  translate_it: 'Перекладіть англійською: складіть речення з плиток. Деякі плитки зайві.',
  listen_quiz: 'Прослухайте запис і оберіть відповідь.',
  listen_choose: 'Прослухайте фразу й оберіть відповідь.',
  listen_match: 'Прослухайте кожен запис і з\u2019єднайте його з потрібним словом.',
}

/** «У дужках — підказка» only when the sentence has a (hint): items that
 *  test a word choice (do/make a favour) have none on purpose. */
function instructionFor(mechanicId: string, item: SelfTestItem | undefined): string {
  const base = INSTRUCTIONS[mechanicId] ?? ''
  if (mechanicId === 'complete_chat' && !item?.choices) return 'Прочитайте переписку й напишіть наступну відповідь англійською.'
  if (mechanicId === 'label_it' && !item?.bank) return 'Напишіть англійською слово для номера, що блимає на картинці.'
  if (mechanicId === 'translate_it' && !item?.tiles) return 'Перекладіть речення англійською й напишіть його.'
  if (mechanicId === 'listen_type' && item?.tiles) return 'Прослухайте й складіть фразу з плиток. Деякі плитки зайві.'
  if (mechanicId === 'fill_the_gap' && /\(.+\)/.test(item?.sentence ?? '')) {
    return `${base} У дужках — підказка.`
  }
  return base
}

export function SelfTestPlayer({ sessionId, title, activities, startIndex, answeredItemIds, homeworkId, activityTitles, attempt = 1, activityVideos }: Props) {
  const lessonTheme = useLessonTheme()
  const router = useRouter()
  const isHomework = !!homeworkId
  const startAt = Math.min(Math.max(startIndex, 0), Math.max(activities.length - 1, 0))
  // Answered items (this page load and before). An activity's queue is fixed
  // when it is opened, so its list never shifts while it is being played.
  const [answered, setAnswered] = useState<Set<string>>(() => new Set(answeredItemIds))
  const unansweredOf = (i: number, set: Set<string>) => {
    const a = activities[i]
    return a?.kind === 'items' ? a.items.filter(it => !set.has(it.id)) : []
  }
  const [index, setIndex] = useState(startAt)
  const [queue, setQueue] = useState<SelfTestItem[]>(() => unansweredOf(startAt, new Set(answeredItemIds)))
  const [pos, setPos] = useState(0)
  const [done, setDone] = useState(activities.length === 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Homework (owner, 2026-12-28): any activity in any order, a pause, finish early.
  const [menuOpen, setMenuOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  /** Opened from the menu: show it even when it is already done (no auto-skip). */
  const [picked, setPicked] = useState(false)

  const playable = (a: SelfTestActivity) => a.kind === 'items' ? a.items.length > 0 : a.kind === 'content' ? a.texts.length > 0 : false
  const totalItems = useMemo(
    () => activities.reduce((n, a) => n + (a.kind === 'items' ? a.items.length : 0), 0),
    [activities],
  )
  const answeredCount = useMemo(
    () => activities.reduce((n, a) => n + (a.kind === 'items' ? a.items.filter(it => answered.has(it.id)).length : 0), 0),
    [activities, answered],
  )
  const left = totalItems - answeredCount

  const activity = activities[index]
  const isEmptyHere = !!activity && (!playable(activity) || (activity.kind === 'items' && queue.length === 0))

  // A reading text stays above the questions that follow it.
  const context = useMemo<SelfTestText[] | null>(() => {
    if (!activity || activity.kind !== 'items') return null
    for (let j = index - 1; j >= 0; j--) {
      const a = activities[j]
      if (a.kind === 'content') return j > 0 && a.texts.length > 0 ? a.texts : null
    }
    return null
  }, [activities, activity, index])

  function enter(i: number, fromMenu = false) {
    setIndex(i)
    setQueue(unansweredOf(i, answered))
    setPos(0)
    setPicked(fromMenu)
    setDone(false)
  }

  /** Something still to do there (unanswered items, or a text not passed yet). */
  const hasWork = (i: number, after: boolean) => {
    const a = activities[i]
    if (!a || !playable(a)) return false
    return a.kind === 'content' ? after : unansweredOf(i, answered).length > 0
  }

  /** Move the server and the screen to the next activity that has something to do. */
  async function advance() {
    setBusy(true)
    setError('')
    let i = index
    while (true) {
      if (i >= activities.length - 1) { setDone(true); setPicked(false); break }
      // Homework jumps straight there; the map test goes one step at a time.
      let next = i + 1
      if (isHomework) {
        while (next < activities.length && !hasWork(next, true)) next++
        if (next >= activities.length) { setDone(true); setPicked(false); break }
      }
      const res = isHomework ? await openHomeworkActivity(sessionId, next) : await advanceSelfTest(sessionId, next)
      if (!res.ok) {
        setError('Не вдалося перейти далі. Перевірте інтернет і спробуйте ще раз.')
        enter(i)
        break
      }
      i = next
      if (hasWork(i, true)) { enter(i); break }
    }
    setBusy(false)
  }

  async function openFromMenu(i: number) {
    setMenuOpen(false)
    if (i === index && !done) return
    setBusy(true)
    setError('')
    const res = await openHomeworkActivity(sessionId, i)
    setBusy(false)
    if (!res.ok) { setError('Не вдалося відкрити вправу. Перевірте інтернет і спробуйте ще раз.'); return }
    enter(i, true)
  }

  // Resuming on an activity with nothing left (or not playable): move on.
  const autoAdvanced = useRef(false)
  useEffect(() => {
    if (!done && isEmptyHere && !picked && !autoAdvanced.current) {
      autoAdvanced.current = true
      void advance()
    }
    if (!isEmptyHere) autoAdvanced.current = false
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, isEmptyHere, index, picked])

  function save(itemId: string, answer: ItemAnswer) {
    // Fire and forget, one retry — the student is never blocked on the network.
    recordItemResponse(sessionId, itemId, answer)
      .then(r => r.ok ? r : new Promise<{ ok: boolean }>(res => setTimeout(() => recordItemResponse(sessionId, itemId, answer).then(res), 2000)))
      .then(r => { if (!r.ok) console.error('[self-test] answer not saved', itemId) })
      .catch(e => console.error('[self-test] answer not saved', itemId, e))
  }

  function markAnswered(ids: string[]) {
    setAnswered(prev => { const n = new Set(prev); for (const id of ids) n.add(id); return n })
  }

  function submit(item: SelfTestItem, answer: ItemAnswer) {
    save(item.id, answer)
    markAnswered([item.id])
    if (pos + 1 < queue.length) setPos(pos + 1)
    else void advance()
  }

  /** Speed Match: the whole activity is one screen, every pair saved at once. */
  function submitAll(answers: Array<{ item: SelfTestItem; answer: ItemAnswer }>) {
    for (const a of answers) save(a.item.id, a.answer)
    markAnswered(answers.map(a => a.item.id))
    void advance()
  }

  // Browsers allow sound only after a tap; the «Завершити» tap unlocks it.
  useEffect(() => { if (homeworkId) bindAudioUnlock() }, [homeworkId])

  async function finish() {
    setBusy(true)
    setError('')
    const res = homeworkId ? await finishHomework(sessionId) : await finishSelfTest(sessionId)
    if (!res.ok) {
      setBusy(false)
      setError(homeworkId ? 'Не вдалося завершити домашнє. Перевірте інтернет і спробуйте ще раз.' : 'Не вдалося завершити тест. Перевірте інтернет і спробуйте ще раз.')
      return
    }
    // Homework only (owner, 2026-12-26): a short neutral tune once it is done — the
    // result is shown next, so it gives nothing away. Never in the map test.
    if (homeworkId) playFinish(null)
    router.push(homeworkId ? `/student/homework/${homeworkId}` : '/student?test=done')
    router.refresh()
  }

  const item = activity?.kind === 'items' ? queue[pos] : undefined
  const percent = totalItems > 0 ? Math.round((answeredCount / totalItems) * 100) : 0
  /** The activities a student can open from the menu, with their state. */
  const menu = activities.map((a, i) => {
    if (!playable(a)) return null
    const name = activityTitles?.[i] ?? `Вправа ${i + 1}`
    if (a.kind !== 'items') return { i, name, text: true, done: 0, total: 0 }
    return { i, name, text: false, done: a.items.filter(it => answered.has(it.id)).length, total: a.items.length }
  }).filter((m): m is NonNullable<typeof m> => m !== null)
  const unfinished = menu.filter(m => !m.text && m.done < m.total)

  return (
    <main className={`play-brand min-h-screen pb-14 bg-slate-900 text-white flex flex-col${lessonTheme === 'light' ? ' play-light' : ''}`}>
      <PlayerThemeToggle alone />
      <header className="px-4 pt-3 pb-2 border-b border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold truncate">{title}{attempt > 1 && <span className="text-slate-400 font-normal"> · спроба {attempt}</span>}</span>
          <div className="flex items-center gap-2 shrink-0">
            {totalItems > 0 && <span className="text-xs text-slate-400 tabular-nums">{answeredCount} / {totalItems}</span>}
            {isHomework && (
              <>
                <button type="button" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${menuOpen ? 'border-violet-400 bg-violet-500/20 text-violet-100' : 'border-slate-700 hover:bg-slate-800 text-slate-200'}`}>
                  <ListChecks className="w-3.5 h-3.5" />Вправи
                </button>
                <button type="button" onClick={() => { setMenuOpen(false); setPaused(true) }} title="Пауза" aria-label="Пауза"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200">
                  <Pause className="w-3.5 h-3.5" /><span className="hidden sm:inline">Пауза</span>
                </button>
              </>
            )}
          </div>
        </div>
        {totalItems > 0 && (
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-violet-500 transition-all" style={{ width: `${percent}%` }} />
          </div>
        )}
        {isHomework && menuOpen && (
          <div className="rounded-2xl border border-slate-700 bg-slate-800/90 p-2 space-y-1 max-h-[60vh] overflow-y-auto">
            {menu.map(m => {
              const complete = !m.text && m.done >= m.total
              const current = m.i === index && !done
              return (
                <button key={m.i} type="button" onClick={() => void openFromMenu(m.i)} disabled={busy}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors disabled:opacity-60 ${current ? 'bg-violet-500/25 ring-1 ring-violet-400' : 'hover:bg-slate-700/70'}`}>
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${complete ? 'bg-emerald-500 text-white' : m.done > 0 ? 'bg-amber-400 text-slate-900' : 'bg-slate-700 text-slate-300'}`}>
                    {complete ? '✓' : m.text ? <FileText className="w-3.5 h-3.5" /> : menu.filter(x => !x.text && x.i <= m.i).length}
                  </span>
                  <span className="flex-1 min-w-0 truncate">{m.name}</span>
                  <span className="text-xs text-slate-400 tabular-nums shrink-0">
                    {m.text ? 'текст' : complete ? 'зроблено' : m.done > 0 ? `${m.done} з ${m.total}` : `${m.total} завд.`}
                  </span>
                </button>
              )
            })}
            <button type="button" onClick={() => { setMenuOpen(false); setDone(true); setPicked(false) }}
              className="w-full mt-1 rounded-xl border border-slate-600 px-3 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700/70">
              Завершити домашнє…
            </button>
          </div>
        )}
      </header>

      {paused && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-800 border border-slate-700 p-6 text-center space-y-4">
            <Pause className="w-10 h-10 text-violet-300 inline" />
            <h2 className="text-xl font-bold">Пауза</h2>
            <p className="text-sm text-slate-300">Відповіді збережено. Поверніться будь-коли — продовжите з цього місця.</p>
            <PrimaryButton onClick={() => setPaused(false)} busy={false}>Продовжити</PrimaryButton>
            <button type="button" onClick={() => router.push('/student')}
              className="w-full py-3 rounded-2xl font-semibold border border-slate-600 hover:bg-slate-700">
              До кабінету
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 w-full max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
        {error && <p className="text-sm text-red-300 bg-red-900/30 rounded-lg px-3 py-2">{error}</p>}

        {done ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-5 w-full max-w-sm">
              {isHomework && left > 0 ? (
                <>
                  <h2 className="text-2xl font-bold">{left === 1 ? 'Залишилося 1 завдання' : `Залишилося ${left} завдань`}</h2>
                  <div className="space-y-2 text-left">
                    {unfinished.map(m => (
                      <button key={m.i} type="button" onClick={() => void openFromMenu(m.i)} disabled={busy}
                        className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-700 hover:bg-slate-800 px-4 py-3 text-sm">
                        <span className="truncate">{m.name}</span>
                        <span className="text-violet-300 font-semibold shrink-0">{m.total - m.done} → </span>
                      </button>
                    ))}
                  </div>
                  <p className="text-slate-400 text-sm">Можна завершити й зараз: завдання без відповіді не зарахуються.</p>
                  <button type="button" onClick={finish} disabled={busy}
                    className="w-full py-3 rounded-2xl font-semibold border border-slate-600 hover:bg-slate-800 disabled:opacity-50 inline-flex items-center justify-center gap-2">
                    {busy && <Loader2 className="w-4 h-4 animate-spin" />}Завершити все одно
                  </button>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 inline" />
                  <h2 className="text-2xl font-bold">Усі завдання пройдено</h2>
                  <p className="text-slate-400 text-sm">{homeworkId ? 'Натисніть «Завершити домашнє»: побачите свій результат і правильні відповіді.' : 'Натисніть «Завершити тест», щоб зберегти результат.'}</p>
                  <PrimaryButton onClick={finish} busy={busy}>{homeworkId ? 'Завершити домашнє' : 'Завершити тест'}</PrimaryButton>
                </>
              )}
            </div>
          </div>
        ) : !activity || (isEmptyHere && !picked) ? (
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
        ) : isEmptyHere ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4 w-full max-w-sm">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 inline" />
              <h2 className="text-xl font-bold">{activityTitles?.[index] ?? 'Вправу'} зроблено</h2>
              <p className="text-slate-400 text-sm">Відповіді й правильні варіанти побачите після завершення домашнього.</p>
              <PrimaryButton onClick={advance} busy={busy}>Далі →</PrimaryButton>
            </div>
          </div>
        ) : item && activity.kind === 'items' ? (
          <>
            {context && <ContextText key={index} texts={context} />}
            <WatchAgain key={`video-${index}`} url={activityVideos?.[index] ?? undefined} openLabel="Переглянути відео ще раз" closeLabel="Сховати відео" />
            <p className="text-sm text-slate-400">{instructionFor(activity.mechanic_id, item)}</p>
            {activity.mechanic_id === 'speed_match' || activity.mechanic_id === 'listen_match' ? (
              <>
                {activity.mechanic_id === 'listen_match' && <RecordingStrip items={queue} />}
                <MatchCard key={index} items={queue} meanings={activity.meanings ?? []} busy={busy} onSubmit={submitAll}
                  mechanic={activity.mechanic_id === 'listen_match' ? 'listen_match' : 'speed_match'} />
              </>
            ) : (
              <>
                {/* The clip outlives its questions (owner, 2027-01-01: answering while it
                    played stopped it, and the next question started it over): keyed by
                    the recording, not the question. */}
                {isClipMechanic(activity.mechanic_id) && item.audio_url && (
                  <ClipPlayer key={item.audio_url} url={item.audio_url} image={item.image_url} autoPlay={item.clip_first === true} />
                )}
                <ItemCard key={item.id} mechanicId={activity.mechanic_id} item={item} busy={busy} onSubmit={a => submit(item, a)} clipOutside />
              </>
            )}
          </>
        ) : null}

        {!done && (
          <p className="text-xs text-slate-500 text-center mt-auto pt-4">
            {isHomework
              ? 'Не знаєте — натисніть «Не знаю». Відповіді зберігаються одразу: «Пауза» — щоб вийти й продовжити пізніше, «Вправи» — щоб вибрати іншу.'
              : 'Тут немає оцінок. Не знаєте — натисніть «Не знаю» або напишіть «?». Відповіді зберігаються одразу — можна закрити сторінку і продовжити пізніше.'}
          </p>
        )}
      </div>
    </main>
  )
}

// ── Adaptive test ────────────────────────────────────────────────────────────
// The server picks every next item from the answers so far (lib/map/engine).
// The student sees one step at a time and «Частина N з M» (3, or 4 with the C1 block) instead of a count:
// how many items there will be depends on the answers.

export function AdaptiveTestPlayer({ sessionId, title, intro, firstStep, topicCheck = false }: {
  sessionId: string
  title: string
  /** «Перевірити» (125): one topic, «Завдання N з M», back to the map. */
  topicCheck?: boolean
  /** The intro text, shown before the first item of a fresh test. */
  intro: SelfTestText[] | null
  firstStep: AdaptiveStep
}) {
  const lessonTheme = useLessonTheme()
  const router = useRouter()
  const [showIntro, setShowIntro] = useState(!!intro && firstStep.kind === 'step')
  const [step, setStep] = useState<AdaptiveStep>(firstStep)
  const [pos, setPos] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stepKey, setStepKey] = useState(0)

  async function save(itemId: string, answer: ItemAnswer): Promise<boolean> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { if ((await recordItemResponse(sessionId, itemId, answer)).ok) return true } catch { /* retry */ }
      await new Promise(r => setTimeout(r, 1500))
    }
    return false
  }

  async function loadNext() {
    setBusy(true)
    setError('')
    try {
      const next = await nextAdaptiveStep(sessionId)
      if (next.kind === 'error') throw new Error('step')
      setStep(next)
      setPos(0)
      setStepKey(k => k + 1)
    } catch {
      setError('Не вдалося завантажити наступне завдання. Перевірте інтернет і спробуйте ще раз.')
    }
    setBusy(false)
  }

  async function submit(item: SelfTestItem, answer: ItemAnswer) {
    if (step.kind !== 'step' || step.activity.kind !== 'items') return
    setBusy(true)
    const ok = await save(item.id, answer)
    if (!ok) { setBusy(false); setError('Відповідь не збереглася. Перевірте інтернет і спробуйте ще раз.'); return }
    if (pos + 1 < step.activity.items.length) { setPos(pos + 1); setBusy(false) }
    else await loadNext()
  }

  async function submitAll(answers: Array<{ item: SelfTestItem; answer: ItemAnswer }>) {
    setBusy(true)
    const results = await Promise.all(answers.map(a => save(a.item.id, a.answer)))
    if (results.some(r => !r)) { setBusy(false); setError('Відповідь не збереглася. Перевірте інтернет і спробуйте ще раз.'); return }
    await loadNext()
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
    router.push('/student/map')
    router.refresh()
  }

  const activity = step.kind === 'step' ? step.activity : null
  const item = activity?.kind === 'items' ? activity.items[pos] : undefined
  const part = step.kind === 'step' ? step.part : 3
  const parts = step.kind === 'step' ? step.parts : 3

  return (
    <main className={`play-brand min-h-screen pb-14 bg-slate-900 text-white flex flex-col${lessonTheme === 'light' ? ' play-light' : ''}`}>
      <PlayerThemeToggle alone />
      <header className="px-4 pt-3 pb-2 border-b border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold truncate">{title}</span>
          {!showIntro && step.kind === 'step' && <span className="text-xs text-slate-400 shrink-0">{topicCheck ? 'Завдання' : 'Частина'} {part} з {parts}</span>}
        </div>
        <div className="flex gap-1">
          {Array.from({ length: parts }, (_, i) => (
            <div key={i} className={`flex-1 h-1.5 rounded-full ${
              step.kind === 'done' || i < part - 1 ? 'bg-violet-500' : i === part - 1 && !showIntro ? 'bg-violet-500/50' : 'bg-slate-800'
            }`} />
          ))}
        </div>
      </header>

      <div className="flex-1 w-full max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
        {error && (
          <div className="space-y-2">
            <p className="text-sm text-red-300 bg-red-900/30 rounded-lg px-3 py-2">{error}</p>
            {step.kind === 'step' && !item && <PrimaryButton onClick={loadNext} busy={busy}>Спробувати ще раз</PrimaryButton>}
          </div>
        )}

        {showIntro && intro ? (
          <>
            <div className="space-y-4">
              {intro.map((t, i) => <ReadingPaper key={i} text={t.text} markdown={t.markdown} />)}
            </div>
            <PrimaryButton onClick={() => setShowIntro(false)} busy={false}>Почати →</PrimaryButton>
          </>
        ) : step.kind === 'done' ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-5 w-full max-w-sm">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 inline" />
              <h2 className="text-2xl font-bold">{topicCheck ? 'Тему перевірено' : 'Тест пройдено'}</h2>
              <p className="text-slate-400 text-sm">
                {topicCheck
                  ? 'Натисніть «Повернутися до карти» — тема оновиться з урахуванням усіх ваших відповідей.'
                  : 'Натисніть «Завершити тест», щоб зберегти результат і скласти карту.'}
              </p>
              <PrimaryButton onClick={finish} busy={busy}>{topicCheck ? 'Повернутися до карти' : 'Завершити тест'}</PrimaryButton>
            </div>
          </div>
        ) : activity?.kind === 'items' && item ? (
          <>
            {step.kind === 'step' && step.context && <ContextText texts={step.context} />}
            <p className="text-sm text-slate-400">{instructionFor(activity.mechanic_id, item)}</p>
            {activity.mechanic_id === 'speed_match' ? (
              <MatchCard key={stepKey} items={activity.items} meanings={activity.meanings ?? []} busy={busy} onSubmit={submitAll} />
            ) : (
              <ItemCard key={`${stepKey}-${item.id}`} mechanicId={activity.mechanic_id} item={item} busy={busy} onSubmit={a => submit(item, a)} />
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            {busy && <Loader2 className="w-6 h-6 animate-spin text-slate-500" />}
          </div>
        )}

        {step.kind === 'step' && (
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

function TileBuilder({ tiles, built, setBuilt }: { tiles: string[]; built: number[]; setBuilt: React.Dispatch<React.SetStateAction<number[]>> }) {
  return (
    <>
      <div className="min-h-[3.25rem] rounded-xl border-2 border-dashed border-slate-600 p-2 flex flex-wrap gap-2" aria-label="Ваша відповідь">
        {built.length === 0 && <span className="text-slate-500 text-base px-1 py-1.5">Торкайтеся плиток нижче…</span>}
        {built.map((t, k) => (
          <button key={`${t}-${k}`} type="button" onClick={() => setBuilt(b => b.filter((_, j) => j !== k))}
            className="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400 text-white text-base">
            {tiles[t]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tiles.map((w, t) => built.includes(t) ? null : (
          <button key={t} type="button" onClick={() => setBuilt(b => [...b, t])}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-600 hover:border-slate-400 text-slate-100 text-base">
            {w}
          </button>
        ))}
      </div>
    </>
  )
}

const isClipMechanic = (m: string) => m === 'listen_quiz' || m === 'listen_choose'

/** Listening Quiz / Listen & Choose in homework: the recording (and its picture)
 *  above the question card, so moving to the clip's next question doesn't stop it. */
function ClipPlayer({ url, image, autoPlay }: { url: string; image?: string; autoPlay: boolean }) {
  return (
    <div className="space-y-3">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="w-full max-h-56 object-cover rounded-xl border border-slate-700" />
      )}
      <AudioPlayButton url={url} lang="uk" autoPlay={autoPlay} />
    </div>
  )
}

function ItemCard({ mechanicId, item, busy, onSubmit, clipOutside = false }: {
  mechanicId: string
  item: SelfTestItem
  busy: boolean
  onSubmit: (answer: ItemAnswer) => void
  /** The clip is drawn by `ClipPlayer` above the card (homework). */
  clipOutside?: boolean
}) {
  const blankCount = item.blanks?.length ?? 0
  const [texts, setTexts] = useState<string[]>(() => Array(blankCount).fill(''))
  const [picks, setPicks] = useState<Array<number | null>>(() => Array(blankCount).fill(null))
  const [fixed, setFixed] = useState(item.incorrect ?? '')
  const [built, setBuilt] = useState<number[]>([])
  const [tapped, setTapped] = useState<number | null>(null)
  const [verdict, setVerdict] = useState<boolean | null>(null)
  const [choice, setChoice] = useState<number | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  function answer(skip: boolean): ItemAnswer {
    switch (mechanicId) {
      case 'fill_the_gap':
        return { mechanic: 'fill_the_gap', blanks: skip ? texts.map(() => null) : texts.map(t => t.trim() || null) }
      case 'word_choice':
        return { mechanic: 'word_choice', selections: skip ? picks.map(() => null) : picks }
      case 'sentence_builder':
        return { mechanic: 'sentence_builder', text: skip ? '' : built.map(i => item.tiles?.[i] ?? '').join(' ') }
      case 'listen_type':
        return { mechanic: 'listen_type', text: skip ? '' : item.tiles ? built.map(i => item.tiles?.[i] ?? '').join(' ') : fixed }
      case 'odd_one_out':
        return { mechanic: 'odd_one_out', choice: skip ? null : choice }
      case 'word_formation':
      case 'rephrase':
        return { mechanic: mechanicId, text: skip ? '' : fixed }
      case 'dialogue_path':
        return { mechanic: 'dialogue_path', choice: skip ? null : choice }
      case 'complete_chat':
        return item.choices
          ? { mechanic: 'complete_chat', choice: skip ? null : choice }
          : { mechanic: 'complete_chat', choice: null, text: skip ? '' : fixed }
      case 'label_it':
        return { mechanic: 'label_it', text: skip ? '' : item.bank ? (picked ?? '') : fixed }
      case 'translate_it':
        return { mechanic: 'translate_it', text: skip ? '' : item.tiles ? built.map(i => item.tiles?.[i] ?? '').join(' ') : fixed }
      case 'find_the_mistake':
        return { mechanic: 'find_the_mistake', word: skip ? null : tapped }
      case 'true_false':
        return { mechanic: 'true_false', value: skip ? null : verdict }
      case 'listen_quiz':
      case 'listen_choose':
        return { mechanic: mechanicId, choice: skip ? null : choice }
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
        {(mechanicId === 'listen_quiz' || mechanicId === 'listen_choose') && item.audio_url ? (
          <div className="space-y-4">
            {!clipOutside && item.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image_url} alt="" className="w-full max-h-56 object-cover rounded-xl border border-slate-700" />
            )}
            {!clipOutside && <AudioPlayButton url={item.audio_url} lang="uk" autoPlay={item.clip_first === true} />}
            <p>{item.question}</p>
            <div className="grid gap-2">
              {(item.choices ?? []).map(c => (
                <button key={c.index} type="button" onClick={() => setChoice(c.index)}
                  className={`text-left rounded-xl border-2 px-4 py-3 text-base transition-colors ${
                    choice === c.index ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200'
                  }`}>
                  {c.text}
                </button>
              ))}
            </div>
          </div>
        ) : mechanicId === 'listen_type' && item.audio_url ? (
          <div className="space-y-4">
            <AudioPlayButton url={item.audio_url} lang="uk" autoPlay />
            {item.tiles ? (
              <TileBuilder tiles={item.tiles} built={built} setBuilt={setBuilt} />
            ) : (
              <input
                {...NOOP_INPUT}
                value={fixed}
                onChange={e => setFixed(e.target.value)}
                onKeyDown={onEnter}
                maxLength={300}
                placeholder="Що ви почули?"
                aria-label="Що ви почули"
                className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none px-3 py-2.5 text-base text-white"
              />
            )}
          </div>
        ) : mechanicId === 'odd_one_out' ? (
          <div className="grid grid-cols-2 gap-2">
            {(item.choices ?? []).map(c => (
              <button key={c.index} type="button" onClick={() => setChoice(c.index)}
                className={`rounded-xl border-2 px-3 py-4 text-base font-semibold transition-colors ${
                  choice === c.index ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200'
                }`}>
                {c.text}
              </button>
            ))}
          </div>
        ) : mechanicId === 'word_formation' || mechanicId === 'rephrase' ? (
          <div className="space-y-4">
            {item.original && <p className="text-slate-300 text-base">{item.original}</p>}
            <div className="flex justify-center">
              <span className="rounded-xl bg-amber-400 px-3 py-1 text-sm font-black tracking-wider text-slate-900">{item.base ?? item.keyword}</span>
            </div>
            <GapSentence sentence={item.sentence ?? ''} value={fixed} onChange={setFixed} onEnter={() => { if (!busy) onSubmit(answer(false)) }} wide={mechanicId === 'rephrase'} />
          </div>
        ) : mechanicId === 'dialogue_path' ? (
          <div className="space-y-4">
            {item.scene && <p className="text-sm italic text-slate-300 bg-slate-800/60 border border-slate-700 rounded-xl px-3 py-2">{item.scene}</p>}
            {item.audio_url && <AudioPlayButton url={item.audio_url} lang="uk" autoPlay />}
            <ChatView chat={item.chat ?? []} reply={{ text: item.choices?.find(c => c.index === choice)?.text ?? '' }} />
            <div className="grid gap-2">
              {(item.choices ?? []).map(c => (
                <button key={c.index} type="button" onClick={() => setChoice(c.index)}
                  className={`text-left rounded-xl border-2 px-4 py-3 text-base transition-colors ${
                    choice === c.index ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200'
                  }`}>
                  {c.text}
                </button>
              ))}
            </div>
          </div>
        ) : mechanicId === 'complete_chat' ? (
          <div className="space-y-4">
            <ChatView chat={item.chat ?? []} reply={{ text: item.choices ? (item.choices.find(c => c.index === choice)?.text ?? '') : fixed }} />
            {item.choices ? (
              <div className="grid gap-2">
                {item.choices.map(c => (
                  <button key={c.index} type="button" onClick={() => setChoice(c.index)}
                    className={`text-left rounded-xl border-2 px-4 py-3 text-base transition-colors ${
                      choice === c.index ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200'
                    }`}>
                    {c.text}
                  </button>
                ))}
              </div>
            ) : (
              <input
                {...NOOP_INPUT}
                value={fixed}
                onChange={e => setFixed(e.target.value)}
                onKeyDown={onEnter}
                maxLength={300}
                placeholder="Ваша відповідь англійською…"
                aria-label="Ваша відповідь"
                className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none px-3 py-2.5 text-base text-white"
              />
            )}
          </div>
        ) : mechanicId === 'label_it' ? (
          <div className="space-y-4">
            <LabelPicture imageUrl={item.image_url} points={item.points ?? []} current={(item.point ?? 1) - 1} />
            <p className="font-semibold text-white">Що під номером {item.point}?</p>
            {item.bank ? (
              <div className="flex flex-wrap gap-2">
                {item.bank.map(w => (
                  <button key={w} type="button" onClick={() => setPicked(w)}
                    className={`px-3 py-1.5 rounded-lg border text-base transition-colors ${
                      picked === w ? 'border-violet-400 bg-violet-500/20 text-white' : 'border-slate-600 bg-slate-900 hover:border-slate-400 text-slate-100'
                    }`}>
                    {w}
                  </button>
                ))}
              </div>
            ) : (
              <input
                {...NOOP_INPUT}
                value={fixed}
                onChange={e => setFixed(e.target.value)}
                onKeyDown={onEnter}
                maxLength={100}
                placeholder="Слово англійською…"
                aria-label={`Слово для номера ${item.point}`}
                className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none px-3 py-2.5 text-base text-white"
              />
            )}
          </div>
        ) : mechanicId === 'translate_it' ? (
          <div className="space-y-4">
            <p className="font-semibold text-white">{item.source}</p>
            {item.tiles ? (
              <TileBuilder tiles={item.tiles} built={built} setBuilt={setBuilt} />
            ) : (
              <input
                {...NOOP_INPUT}
                value={fixed}
                onChange={e => setFixed(e.target.value)}
                onKeyDown={onEnter}
                maxLength={300}
                placeholder="Англійською…"
                aria-label="Речення англійською"
                className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none px-3 py-2.5 text-base text-white"
              />
            )}
          </div>
        ) : mechanicId === 'sentence_builder' ? (
          <div className="space-y-4">
            {item.prompt && <p className="text-slate-400 text-base">{item.prompt}</p>}
            <div className="min-h-[3.25rem] rounded-xl border-2 border-dashed border-slate-600 p-2 flex flex-wrap gap-2" aria-label="Ваше речення">
              {built.length === 0 && <span className="text-slate-500 text-base px-1 py-1.5">Торкайтеся плиток нижче…</span>}
              {built.map((t, k) => (
                <button key={`${t}-${k}`} type="button" onClick={() => setBuilt(b => b.filter((_, j) => j !== k))}
                  className="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400 text-white text-base">
                  {item.tiles?.[t]}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(item.tiles ?? []).map((w, t) => built.includes(t) ? null : (
                <button key={t} type="button" onClick={() => setBuilt(b => [...b, t])}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-600 hover:border-slate-400 text-slate-100 text-base">
                  {w}
                </button>
              ))}
            </div>
          </div>
        ) : mechanicId === 'find_the_mistake' ? (
          <p className="flex flex-wrap gap-x-1 gap-y-2">
            {(item.words ?? []).map((w, k) => (
              <button key={k} type="button" onClick={() => setTapped(k === tapped ? null : k)}
                className={`px-1.5 py-0.5 rounded-md border-2 transition-colors ${
                  tapped === k ? 'border-violet-400 bg-violet-500/20 text-white' : 'border-transparent hover:border-slate-500'
                }`}>
                {w}
              </button>
            ))}
          </p>
        ) : mechanicId === 'true_false' ? (
          <div className="space-y-4">
            <p>{item.statement}</p>
            <div className="grid grid-cols-2 gap-2">
              {([true, false] as const).map(v => (
                <button key={String(v)} type="button" onClick={() => setVerdict(v)}
                  className={`rounded-xl border-2 px-4 py-3 text-base font-semibold transition-colors ${
                    verdict === v ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200'
                  }`}>
                  {v ? 'Правда' : 'Неправда'}
                </button>
              ))}
            </div>
          </div>
        ) : mechanicId === 'correct_the_mistake' ? (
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


/** Listen & Match: the numbered recordings above the matching card. */
function RecordingStrip({ items }: { items: SelfTestItem[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(it => it.audio_url && (
        <div key={it.id} className="rounded-xl border border-slate-700 bg-slate-800 p-3 space-y-2">
          <p className="text-sm font-semibold text-slate-300">{it.front}</p>
          <AudioPlayButton url={it.audio_url} lang="uk" />
        </div>
      ))}
    </div>
  )
}
