'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check, Delete, Dumbbell, Headphones, RotateCcw, Sparkles, X } from 'lucide-react'
import { SpeakButton, canSpeak, speakWord } from '@/components/vocab/speak-button'
import { reviewWord } from '@/lib/actions/word-training'
import { bareWord, checkTyped, chooseOptions, exerciseFor, gapSentence, letterTiles, matchGroup, meaningOf, shuffle, tilesMakeWord, wordOptions, type ExerciseKind, type TrainWord } from '@/lib/word-training'

interface Item { word: TrainWord; kind: ExerciseKind; options: string[]; retry: boolean; tiles?: string[]; gap?: string; group?: TrainWord[] }
type Outcome = 'right' | 'typo' | 'wrong'
interface Done { word: TrainWord; outcome: Outcome; days: number | null; known: boolean }

/** «1 день», «3 дні», «7 днів». */
export function daysUk(n: number): string {
  const m10 = n % 10, m100 = n % 100
  const w = m10 === 1 && m100 !== 11 ? 'день' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'дні' : 'днів'
  return `${n} ${w}`
}

function build(word: TrainWord, pool: TrainWord[], listen: boolean, retry: boolean): Item {
  const meanings = chooseOptions(word, pool)
  const words = wordOptions(word, pool)
  const gap = gapSentence(word.example, word.word)
  // A word coming back after a mistake gets the easy version.
  const kind = exerciseFor(retry ? 0 : word.step, { canListen: listen || !!word.audioUrl, optionCount: meanings.length, wordCount: words.length, hasGap: !!gap })
  const options = kind === 'reverse' || kind === 'gap' ? words : meanings
  return { word, kind, options, retry, ...(kind === 'letters' ? { tiles: letterTiles(word.word) } : {}), ...(kind === 'gap' ? { gap } : {}) }
}

/** The session: new words paired in one Match round first, then one item per word. */
function buildQueue(words: TrainWord[], pool: TrainWord[], listen: boolean): Item[] {
  const group = matchGroup(words)
  const inGroup = new Set(group.map(w => w.id))
  const rest = words.filter(w => !inGroup.has(w.id)).map(w => build(w, pool, listen, false))
  return group.length ? [{ word: group[0], kind: 'match', options: [], retry: false, group }, ...rest] : rest
}

const PROMPT: Record<ExerciseKind, string> = {
  match: 'З’єднайте слова з перекладом',
  choose: 'Оберіть переклад',
  reverse: 'Оберіть слово',
  letters: 'Складіть слово',
  listen: 'Послухайте й напишіть',
  gap: 'Яке слово пропущено?',
  recall: 'Напишіть англійською',
}

/**
 * Word training (160, stage 9b): today's words with different exercises —
 * new words paired in a Match round, then each word gets an exercise its
 * step calls for (choose, pick the word, build it from letters, listen and
 * type, fill the gap, recall). The first answer counts and moves the word on
 * (1, 3, 7, 14, 30 days); a wrong word comes back at the end once more, in
 * the easy version, for practice.
 */
export function WordTrainer({ words, pool, dueTotal }: { words: TrainWord[]; pool: TrainWord[]; dueTotal: number }) {
  const router = useRouter()
  const [listen, setListen] = useState(false)
  useEffect(() => { setListen(canSpeak()) }, [])
  const initial = useMemo(() => shuffle(words), [words])
  const [queue, setQueue] = useState<Item[]>([])
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<{ outcome: Outcome; picked?: string } | null>(null)
  const [typed, setTyped] = useState('')
  const [built, setBuilt] = useState<number[]>([])
  const [done, setDone] = useState<Done[]>([])
  // A new set of words (first load, «Ще слова» → refresh): start over.
  useEffect(() => {
    setQueue(buildQueue(initial, pool, listen))
    setIndex(0); setAnswer(null); setTyped(''); setBuilt([]); setDone([])
  }, [initial, pool, listen])
  const inputRef = useRef<HTMLInputElement>(null)

  const item = queue[index]
  const finished = queue.length > 0 && index >= queue.length
  const firstCount = initial.length

  useEffect(() => {
    if (!item || answer || item.kind === 'match') return
    if (item.kind === 'listen' || item.kind === 'choose') speakWord(item.word.word, item.word.audioUrl)
    if (item.kind === 'listen' || item.kind === 'recall') setTimeout(() => inputRef.current?.focus(), 50)
  }, [item, answer])

  /** One word answered for the first time: save it, queue a retry when wrong. */
  const record = useCallback((word: TrainWord, outcome: Outcome) => {
    const correct = outcome !== 'wrong'
    if (!correct) setQueue(q => [...q, build(word, pool, listen, true)])
    setDone(d => [...d, { word, outcome, days: null, known: false }])
    reviewWord(word.id, correct).then(r => {
      if (r.ok) setDone(d => d.map(x => x.word.id === word.id ? { ...x, days: r.days, known: r.known } : x))
      else toast.error('Не вдалося зберегти відповідь.')
    }).catch(() => toast.error('Не вдалося зберегти відповідь.'))
  }, [pool, listen])

  const settle = useCallback((outcome: Outcome, picked?: string) => {
    if (!item || answer) return
    setAnswer({ outcome, picked })
    if (item.kind !== 'listen') speakWord(item.word.word, item.word.audioUrl)
    if (!item.retry) record(item.word, outcome)
  }, [item, answer, record])

  const next = useCallback(() => {
    setAnswer(null); setTyped(''); setBuilt([]); setIndex(i => i + 1)
  }, [])

  useEffect(() => {
    if (!answer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); next() } }
    const t = setTimeout(() => window.addEventListener('keydown', onKey), 150)
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey) }
  }, [answer, next])

  // Letters: check once every tile is placed.
  useEffect(() => {
    if (!item || item.kind !== 'letters' || answer || !item.tiles) return
    if (built.length === item.tiles.length) settle(tilesMakeWord(built.map(i => item.tiles![i]), item.word.word) ? 'right' : 'wrong')
  }, [built, item, answer, settle])

  if (words.length === 0) {
    return (
      <Shell>
        <div className="text-center py-10 space-y-3">
          <Sparkles className="w-10 h-10 text-emerald-500 mx-auto" />
          <h2 className="text-2xl font-extrabold text-slate-900">На сьогодні все</h2>
          <p className="text-slate-500">Слова, які пора повторити, з’являться тут. Нові слова з уроків можна тренувати одразу.</p>
          <Link href="/student/words" className="inline-block mt-2 px-5 py-2.5 rounded-2xl bg-violet-600 text-white font-semibold hover:bg-violet-700">До словника</Link>
        </div>
      </Shell>
    )
  }

  if (finished) {
    const right = done.filter(d => d.outcome !== 'wrong').length
    const more = dueTotal - firstCount
    return (
      <Shell>
        <div className="text-center space-y-2 pb-4">
          <Sparkles className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="text-2xl font-extrabold text-slate-900">Готово!</h2>
          <p className="text-slate-600">Правильно з першого разу: <span className="font-bold tabular-nums">{right} з {firstCount}</span></p>
        </div>
        <ul className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200 bg-white">
          {done.map(d => (
            <li key={d.word.id} className="flex items-center gap-3 px-4 py-2.5">
              {d.outcome === 'wrong' ? <X className="w-4 h-4 text-rose-500 shrink-0" /> : <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
              <span className="font-semibold text-slate-900">{d.word.word}</span>
              <span className="text-slate-500 truncate flex-1">{meaningOf(d.word)}</span>
              <span className="text-xs text-slate-400 shrink-0">
                {d.known ? 'вивчено 🎉' : d.days === null ? '' : `знову через ${daysUk(d.days)}`}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-center gap-2 pt-5">
          {more > 0 && (
            <button type="button" onClick={() => router.refresh()} className="px-5 py-2.5 rounded-2xl bg-violet-600 text-white font-semibold hover:bg-violet-700 inline-flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Ще {more > 15 ? 15 : more} слів
            </button>
          )}
          <Link href="/student/words" className="px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">До словника</Link>
        </div>
      </Shell>
    )
  }

  if (!item) return <Shell><div className="h-64" /></Shell>

  const progress = Math.min(done.length, firstCount) / firstCount
  const head = (
    <div className="flex items-center gap-3 mb-5">
      <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all" style={{ width: `${progress * 100}%` }} />
      </div>
      <span className="text-xs font-semibold text-slate-500 tabular-nums">{Math.min(done.length, firstCount)} / {firstCount}</span>
    </div>
  )

  if (item.kind === 'match' && item.group) {
    return (
      <Shell>
        {head}
        <MatchRound key={index} words={item.group} onWord={record} onDone={next} />
      </Shell>
    )
  }

  const w = item.word
  const meaning = meaningOf(w)
  const note = w.translations?.uk && w.meaning && w.meaning !== meaning ? w.meaning : ''
  const typedCheck = () => settle(checkTyped(typed, w.word))
  const pickedRight = (o: string) => item.kind === 'reverse' || item.kind === 'gap' ? o === w.word : o === meaning

  return (
    <Shell>
      {head}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[11px] font-bold uppercase tracking-wide text-violet-600 bg-violet-50 rounded-full px-2.5 py-1">{PROMPT[item.kind]}</span>
        {item.retry && !answer && <span className="text-[11px] font-semibold text-amber-600">ще раз це слово</span>}
      </div>

      <div className="space-y-5">
        {item.kind === 'choose' && (
          <div className="flex items-center gap-3">
            <h2 className="text-4xl font-black tracking-tight text-slate-900 break-words">{w.word}</h2>
            <SpeakButton word={w.word} audioUrl={w.audioUrl} />
          </div>
        )}
        {(item.kind === 'reverse' || item.kind === 'recall' || item.kind === 'letters') && (
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">{meaning}</h2>
            {note && <p className="text-slate-500 mt-1">{note}</p>}
            {item.kind === 'recall' && gapSentence(w.example, w.word) && <p className="mt-3 text-slate-600 italic">{gapSentence(w.example, w.word)}</p>}
          </div>
        )}
        {item.kind === 'gap' && (
          <div>
            <p className="text-2xl font-bold leading-snug text-slate-900">{answer ? w.example : item.gap}</p>
            <p className="text-slate-500 mt-1">{meaning}</p>
          </div>
        )}
        {item.kind === 'listen' && (
          <button type="button" onClick={() => speakWord(w.word, w.audioUrl)} className="w-20 h-20 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-600/30 hover:bg-violet-700" aria-label="Послухати ще раз">
            <Headphones className="w-9 h-9" />
          </button>
        )}

        {(item.kind === 'choose' || item.kind === 'reverse' || item.kind === 'gap') && (
          <div className="grid sm:grid-cols-2 gap-2">
            {item.options.map(o => {
              const isRight = pickedRight(o)
              const state = !answer ? 'idle' : isRight ? 'right' : o === answer.picked ? 'wrong' : 'dim'
              return (
                <button
                  key={o}
                  type="button"
                  disabled={!!answer}
                  onClick={() => settle(isRight ? 'right' : 'wrong', o)}
                  className={`text-left px-4 py-3 rounded-2xl ring-1 font-medium transition-colors ${
                    state === 'idle' ? 'bg-white ring-slate-200 hover:ring-violet-400 hover:bg-violet-50 text-slate-800'
                    : state === 'right' ? 'bg-emerald-50 ring-emerald-400 text-emerald-800'
                    : state === 'wrong' ? 'bg-rose-50 ring-rose-400 text-rose-800'
                    : 'bg-white ring-slate-100 text-slate-400'
                  }`}
                >{o}</button>
              )
            })}
          </div>
        )}

        {item.kind === 'letters' && item.tiles && (
          <div className="space-y-4">
            <div className={`min-h-[3.25rem] flex flex-wrap items-center gap-1.5 rounded-2xl px-3 py-2 ring-2 ${
              !answer ? 'ring-violet-200 bg-violet-50/40' : answer.outcome === 'wrong' ? 'ring-rose-300 bg-rose-50' : 'ring-emerald-300 bg-emerald-50'}`}>
              {built.length === 0 && <span className="text-sm text-slate-400">Натискайте на {/\s/.test(bareWord(w.word)) ? 'слова' : 'літери'} по порядку</span>}
              {built.map((ti, k) => (
                <button key={k} type="button" disabled={!!answer} onClick={() => setBuilt(b => b.filter((_, j) => j !== k))}
                  className="px-2.5 py-1.5 rounded-xl bg-white ring-1 ring-violet-300 font-bold text-slate-900 text-lg">{item.tiles![ti]}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.tiles.map((t, ti) => (
                <button key={ti} type="button" disabled={!!answer || built.includes(ti)} onClick={() => setBuilt(b => [...b, ti])}
                  className="min-w-[2.6rem] px-2.5 py-2 rounded-xl bg-white ring-1 ring-slate-200 shadow-sm font-bold text-lg text-slate-800 hover:ring-violet-400 disabled:opacity-25 disabled:shadow-none">{t}</button>
              ))}
            </div>
            {!answer && (
              <div className="flex gap-2">
                <button type="button" disabled={!built.length} onClick={() => setBuilt(b => b.slice(0, -1))} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-100 text-slate-600 font-semibold disabled:opacity-40"><Delete className="w-4 h-4" /> Стерти</button>
                <button type="button" onClick={() => settle('wrong')} className="px-4 py-2 rounded-2xl text-slate-500 hover:text-slate-800">Не знаю</button>
              </div>
            )}
          </div>
        )}

        {(item.kind === 'listen' || item.kind === 'recall') && (
          <form onSubmit={e => { e.preventDefault(); if (!answer) typedCheck() }} className="flex flex-wrap gap-2">
            <input
              ref={inputRef}
              value={typed}
              onChange={e => setTyped(e.target.value)}
              disabled={!!answer}
              autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              placeholder="Слово"
              aria-label="Ваша відповідь"
              className="flex-1 min-w-[12rem] px-4 py-3 rounded-2xl ring-1 ring-slate-200 focus:ring-2 focus:ring-violet-500 outline-none text-lg disabled:bg-slate-50"
            />
            {!answer && (
              <>
                <button type="submit" disabled={!typed.trim()} className="px-5 py-3 rounded-2xl bg-violet-600 text-white font-semibold hover:bg-violet-700 disabled:opacity-40">Перевірити</button>
                <button type="button" onClick={() => settle('wrong')} className="px-4 py-3 rounded-2xl text-slate-500 hover:text-slate-800">Не знаю</button>
              </>
            )}
          </form>
        )}
      </div>

      {answer && (
        <div className={`mt-6 rounded-2xl p-4 ring-1 ${answer.outcome === 'wrong' ? 'bg-rose-50 ring-rose-200' : 'bg-emerald-50 ring-emerald-200'}`}>
          <p className={`font-bold ${answer.outcome === 'wrong' ? 'text-rose-700' : 'text-emerald-700'}`}>
            {answer.outcome === 'right' ? 'Правильно!' : answer.outcome === 'typo' ? 'Майже! Одна літера інакше.' : 'Правильна відповідь:'}
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="text-xl font-extrabold text-slate-900">{w.word}</span>
            <SpeakButton word={w.word} audioUrl={w.audioUrl} size="sm" />
            <span className="text-slate-600">— {meaning}</span>
          </div>
          {w.example && item.kind !== 'gap' && <p className="text-sm text-slate-600 mt-1 italic">{w.example}</p>}
          <button type="button" onClick={next} className="mt-4 px-5 py-2.5 rounded-2xl bg-slate-900 text-white font-semibold hover:bg-slate-800">Далі</button>
        </div>
      )}
    </Shell>
  )
}

/**
 * Match: tap a word, then its translation. A wrong pair counts against the
 * word picked (first answer only); a right pair goes green and stays.
 */
function MatchRound({ words, onWord, onDone }: { words: TrainWord[]; onWord: (w: TrainWord, o: Outcome) => void; onDone: () => void }) {
  const [right] = useState(() => shuffle(words))
  const [picked, setPicked] = useState<string | null>(null)
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [missed, setMissed] = useState<Set<string>>(new Set())
  const [flash, setFlash] = useState<{ left: string; right: string } | null>(null)
  const all = matched.size === words.length

  function pickRight(id: string) {
    if (!picked || matched.has(id) || flash) return
    const word = words.find(w => w.id === picked)!
    if (id === picked) {
      speakWord(word.word, word.audioUrl)
      setMatched(m => new Set(m).add(id))
      if (!missed.has(id)) onWord(word, 'right')
      setPicked(null)
    } else {
      if (!missed.has(picked)) { setMissed(m => new Set(m).add(picked)); onWord(word, 'wrong') }
      setFlash({ left: picked, right: id })
      setTimeout(() => { setFlash(null); setPicked(null) }, 600)
    }
  }

  const cell = (state: 'idle' | 'picked' | 'done' | 'bad') => `w-full text-left px-3.5 py-3 rounded-2xl ring-1 font-semibold transition-colors ${
    state === 'done' ? 'bg-emerald-50 ring-emerald-300 text-emerald-700'
    : state === 'bad' ? 'bg-rose-50 ring-rose-400 text-rose-700'
    : state === 'picked' ? 'bg-violet-600 ring-violet-600 text-white'
    : 'bg-white ring-slate-200 text-slate-800 hover:ring-violet-400'}`

  return (
    <div className="space-y-4">
      <div><span className="text-[11px] font-bold uppercase tracking-wide text-violet-600 bg-violet-50 rounded-full px-2.5 py-1">{PROMPT.match}</span></div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-2">
          {words.map(w => (
            <button key={w.id} type="button" disabled={matched.has(w.id)}
              onClick={() => { setPicked(w.id); speakWord(w.word, w.audioUrl) }}
              className={cell(matched.has(w.id) ? 'done' : flash?.left === w.id ? 'bad' : picked === w.id ? 'picked' : 'idle')}>{w.word}</button>
          ))}
        </div>
        <div className="space-y-2">
          {right.map(w => (
            <button key={w.id} type="button" disabled={matched.has(w.id) || !picked}
              onClick={() => pickRight(w.id)}
              className={cell(matched.has(w.id) ? 'done' : flash?.right === w.id ? 'bad' : 'idle')}>{meaningOf(w)}</button>
          ))}
        </div>
      </div>
      {all && (
        <div className="rounded-2xl p-4 ring-1 bg-emerald-50 ring-emerald-200 flex flex-wrap items-center gap-3">
          <p className="font-bold text-emerald-700 flex-1">
            {missed.size ? `Готово! З помилкою: ${missed.size} — ці слова ще повторимо.` : 'Усі пари правильно!'}
          </p>
          <button type="button" autoFocus onClick={onDone} className="px-5 py-2.5 rounded-2xl bg-slate-900 text-white font-semibold hover:bg-slate-800">Далі</button>
        </div>
      )}
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="max-w-2xl mx-auto rounded-[28px] bg-white ring-1 ring-slate-200 shadow-sm p-6 sm:p-8">
      <div className="flex items-center gap-2 mb-5 text-violet-700">
        <Dumbbell className="w-5 h-5" />
        <span className="font-bold">Тренування слів</span>
      </div>
      {children}
    </section>
  )
}
