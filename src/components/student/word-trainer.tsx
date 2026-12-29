'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check, Dumbbell, Headphones, RotateCcw, Sparkles, X } from 'lucide-react'
import { SpeakButton, canSpeak, speakWord } from '@/components/vocab/speak-button'
import { reviewWord } from '@/lib/actions/word-training'
import { checkTyped, chooseOptions, exerciseFor, meaningOf, shuffle, type ExerciseKind, type TrainWord } from '@/lib/word-training'

interface Item { word: TrainWord; kind: ExerciseKind; options: string[]; retry: boolean }
type Outcome = 'right' | 'typo' | 'wrong'
interface Done { word: TrainWord; outcome: Outcome; days: number | null; known: boolean }

/** «1 день», «3 дні», «7 днів». */
export function daysUk(n: number): string {
  const m10 = n % 10, m100 = n % 100
  const w = m10 === 1 && m100 !== 11 ? 'день' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'дні' : 'днів'
  return `${n} ${w}`
}

function blank(example: string, word: string): string {
  if (!example) return ''
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`\\b${esc}\\w*`, 'gi')
  return re.test(example) ? example.replace(re, '_____') : ''
}

function build(word: TrainWord, pool: TrainWord[], listen: boolean, retry: boolean): Item {
  const options = chooseOptions(word, pool)
  const kind = exerciseFor(word.step, { canListen: listen, optionCount: options.length })
  return { word, kind, options, retry }
}

/**
 * Word training (160, stage 9b): today's words one by one, each with the
 * exercise its step calls for. The first answer counts and moves the word
 * on (1, 3, 7, 14, 30 days); a wrong word comes back at the end once more
 * for practice.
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
  const [done, setDone] = useState<Done[]>([])
  // A new set of words (first load, «Ще слова» → refresh): start over.
  useEffect(() => {
    setQueue(initial.map(w => build(w, pool, listen, false)))
    setIndex(0); setAnswer(null); setTyped(''); setDone([])
  }, [initial, pool, listen])
  const inputRef = useRef<HTMLInputElement>(null)

  const item = queue[index]
  const finished = queue.length > 0 && index >= queue.length
  const firstCount = initial.length

  useEffect(() => {
    if (!item || answer) return
    if (item.kind === 'listen' || item.kind === 'choose') speakWord(item.word.word, item.word.audioUrl)
    if (item.kind !== 'choose') setTimeout(() => inputRef.current?.focus(), 50)
  }, [item, answer])

  const settle = useCallback((outcome: Outcome, picked?: string) => {
    if (!item || answer) return
    setAnswer({ outcome, picked })
    if (item.kind !== 'listen') speakWord(item.word.word, item.word.audioUrl)
    if (item.retry) return
    const correct = outcome !== 'wrong'
    if (!correct) setQueue(q => [...q, build(item.word, pool, listen, true)])
    const entry: Done = { word: item.word, outcome, days: null, known: false }
    setDone(d => [...d, entry])
    reviewWord(item.word.id, correct).then(r => {
      if (r.ok) setDone(d => d.map(x => x.word.id === item.word.id ? { ...x, days: r.days, known: r.known } : x))
      else toast.error('Не вдалося зберегти відповідь.')
    }).catch(() => toast.error('Не вдалося зберегти відповідь.'))
  }, [item, answer, pool, listen])

  const next = useCallback(() => {
    setAnswer(null); setTyped(''); setIndex(i => i + 1)
  }, [])

  useEffect(() => {
    if (!answer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); next() } }
    const t = setTimeout(() => window.addEventListener('keydown', onKey), 150)
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey) }
  }, [answer, next])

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

  const w = item.word
  const meaning = meaningOf(w)
  const note = w.translations?.uk && w.meaning && w.meaning !== meaning ? w.meaning : ''
  const progress = Math.min(done.length, firstCount) / firstCount
  const typedCheck = () => settle(checkTyped(typed, w.word))

  return (
    <Shell>
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all" style={{ width: `${progress * 100}%` }} />
        </div>
        <span className="text-xs font-semibold text-slate-500 tabular-nums">{Math.min(done.length + (answer || item.retry ? 0 : 1), firstCount)} / {firstCount}</span>
      </div>

      {item.retry && !answer && <p className="text-xs font-semibold text-amber-600 mb-2">Ще раз це слово</p>}

      {item.kind === 'choose' && (
        <div className="space-y-5">
          <p className="text-sm text-slate-500">Оберіть значення</p>
          <div className="flex items-center gap-3">
            <h2 className="text-4xl font-black tracking-tight text-slate-900">{w.word}</h2>
            <SpeakButton word={w.word} audioUrl={w.audioUrl} />
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {item.options.map(o => {
              const isRight = o === meaning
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
        </div>
      )}

      {item.kind !== 'choose' && (
        <div className="space-y-5">
          {item.kind === 'listen' ? (
            <>
              <p className="text-sm text-slate-500">Послухайте й напишіть слово</p>
              <button type="button" onClick={() => speakWord(w.word, w.audioUrl)} className="w-20 h-20 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-600/30 hover:bg-violet-700" aria-label="Послухати ще раз">
                <Headphones className="w-9 h-9" />
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-500">Напишіть слово англійською</p>
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">{meaning}</h2>
                {note && <p className="text-slate-500 mt-1">{note}</p>}
                {blank(w.example ?? '', w.word) && <p className="mt-3 text-slate-600 italic">{blank(w.example ?? '', w.word)}</p>}
              </div>
            </>
          )}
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
        </div>
      )}

      {answer && (
        <div className={`mt-6 rounded-2xl p-4 ring-1 ${answer.outcome === 'wrong' ? 'bg-rose-50 ring-rose-200' : 'bg-emerald-50 ring-emerald-200'}`}>
          <p className={`font-bold ${answer.outcome === 'wrong' ? 'text-rose-700' : 'text-emerald-700'}`}>
            {answer.outcome === 'right' ? 'Правильно!' : answer.outcome === 'typo' ? 'Майже! Одна літера інакше.' : item.kind === 'choose' ? 'Не те значення.' : 'Правильна відповідь:'}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xl font-extrabold text-slate-900">{w.word}</span>
            <SpeakButton word={w.word} audioUrl={w.audioUrl} size="sm" />
            <span className="text-slate-600">— {meaning}</span>
          </div>
          {w.example && <p className="text-sm text-slate-600 mt-1 italic">{w.example}</p>}
          <button type="button" onClick={next} className="mt-4 px-5 py-2.5 rounded-2xl bg-slate-900 text-white font-semibold hover:bg-slate-800">Далі</button>
        </div>
      )}
    </Shell>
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
