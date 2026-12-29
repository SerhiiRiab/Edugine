'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { SpeakButton } from '@/components/vocab/speak-button'
import { toast } from 'sonner'
import { BookOpen, CalendarClock, Check, ChevronDown, Dumbbell, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import { wordsUk } from '@/components/student/cabinet-tiles'
import { addOwnWord, deleteMyWord, setWordKnown } from '@/lib/actions/my-words'
import { vocabDisplay } from '@/lib/lesson-vocabulary'
import { Example } from '@/components/play/vocabulary-overlay'
import type { MyWord } from '@/lib/my-words'
import { daysUntil, listProgress, MAX_STEP, nextReviewDay, stageOf } from '@/lib/word-training'

type Filter = 'all' | 'learning' | 'known'
type Kind = 'all' | 'words' | 'phrases'

/**
 * «Мій словник» (112): the student's own words — progress, filter, search,
 * add a word, mark «Знаю», delete. The page re-renders after each change.
 */
export function MyWordsManager({ words, due = null }: { words: MyWord[]; due?: number | null }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [kind, setKind] = useState<Kind>('all')
  const phraseCount = words.filter(w => w.phrase).length
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(words.length === 0)
  const known = words.filter(w => w.known).length
  const learning = words.length - known
  const pct = listProgress(words)
  const [now] = useState(() => new Date())
  const upcoming = useMemo(() => nextReviewDay(words, now), [words, now])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter(w => {
      if (filter === 'learning' && w.known) return false
      if (filter === 'known' && !w.known) return false
      if (kind === 'words' && w.phrase) return false
      if (kind === 'phrases' && !w.phrase) return false
      if (!q) return true
      const d = vocabDisplay(w)
      return w.word.toLowerCase().includes(q) || d.main.toLowerCase().includes(q) || (d.note ?? '').toLowerCase().includes(q)
    })
  }, [words, filter, kind, query])

  const tabs: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'Усі', count: words.length },
    { key: 'learning', label: 'Вчу', count: learning },
    { key: 'known', label: 'Знаю', count: known },
  ]

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-violet-700 via-violet-600 to-fuchsia-600 text-white p-6 sm:p-8 shadow-lg shadow-violet-900/20">
        <div aria-hidden className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/4 w-80 h-44 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="w-12 h-12 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </span>
          <div className="flex-1 min-w-[12rem]">
            <h1 className="text-3xl font-extrabold tracking-tight whitespace-nowrap">My Vocabulary</h1>
          </div>
          {due !== null && learning > 0 && (
            due > 0 ? (
              <Link href="/student/words/train" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white text-violet-700 font-bold shadow-sm hover:bg-violet-50">
                <Dumbbell className="w-4 h-4" /> Тренувати · {due} {wordsUk(due)}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 text-sm text-violet-50 bg-white/12 ring-1 ring-white/20 rounded-2xl px-3.5 py-2">
                <CalendarClock className="w-4 h-4 shrink-0" />
                <span>
                  На сьогодні все ✓
                  {upcoming && <> · далі {whenUk(upcoming.days)}, <span className="font-bold tabular-nums">{upcoming.count}</span> {wordsUk(upcoming.count)}</>}
                </span>
              </span>
            )
          )}
        </div>
        <div className="relative mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          <Stat value={words.length} label="усього" />
          <Stat value={learning} label="вчу" />
          <Stat value={known} label="знаю" />
        </div>
        {words.length > 0 && (
          <div className="relative mt-5">
            <div className="flex items-center justify-between text-xs text-violet-100/90 mb-1.5">
              <span title="Кожне правильне повторення просуває слово на етап; вивчене слово — увесь шлях">Прогрес вивчення</span>
              <span className="font-semibold tabular-nums">{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-white transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </section>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex p-1 rounded-2xl bg-white ring-1 ring-slate-200">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`px-3.5 py-1.5 rounded-xl text-sm font-semibold transition-colors ${
                filter === t.key ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label} <span className={`tabular-nums ${filter === t.key ? 'text-violet-200' : 'text-slate-400'}`}>{t.count}</span>
            </button>
          ))}
        </div>
        {phraseCount > 0 && (
          <div className="inline-flex p-1 rounded-2xl bg-white ring-1 ring-slate-200">
            {([['all', 'Усе', words.length], ['words', 'Слова', words.length - phraseCount], ['phrases', 'Фрази', phraseCount]] as const).map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                onClick={() => setKind(key)}
                aria-pressed={kind === key}
                className={`px-3 py-1.5 rounded-xl text-sm font-semibold transition-colors ${
                  kind === key ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {label} <span className={`tabular-nums ${kind === key ? 'text-amber-100' : 'text-slate-400'}`}>{n}</span>
              </button>
            ))}
          </div>
        )}
        {words.length > 0 && (
          <label className="relative flex-1 min-w-[10rem]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Пошук слова"
              aria-label="Пошук слова"
              className="w-full pl-9 pr-3 py-2 rounded-2xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-violet-400 outline-none text-sm"
            />
          </label>
        )}
        <button
          type="button"
          onClick={() => setAdding(a => !a)}
          className={`ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-sm font-semibold transition-colors ${
            adding ? 'bg-white ring-1 ring-slate-200 text-slate-600 hover:text-slate-800' : 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm'
          }`}
        >
          {adding ? <><X className="w-4 h-4" /> Закрити</> : <><Plus className="w-4 h-4" /> Додати слово</>}
        </button>
      </div>

      {adding && <AddWordForm onDone={() => setAdding(false)} />}

      {/* Words */}
      {words.length === 0 ? (
        <div className="text-center rounded-[28px] border-2 border-dashed border-violet-200 bg-white/60 px-6 py-12">
          <Sparkles className="w-8 h-8 text-violet-400 mx-auto" />
          <p className="mt-3 font-semibold text-slate-700">Тут поки порожньо</p>
          <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
            Додайте слово самі або натисніть «Add to My Vocabulary» біля слова, коли викладач показує слова уроку.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <p className="text-center text-sm text-slate-500 py-10">
          {query.trim() ? 'Нічого не знайдено.' : filter === 'known' ? 'Ще немає слів, які ви знаєте. Усе попереду!' : 'Усі слова вже вивчені 🎉'}
        </p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 items-start">
          {visible.map(w => <WordCard key={w.id} w={w} now={now} />)}
        </ul>
      )}
    </div>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/12 ring-1 ring-white/20 px-3 py-3 backdrop-blur-sm">
      <p className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">{value}</p>
      <p className="text-xs text-violet-100/90 mt-1">{label}</p>
    </div>
  )
}

function AddWordForm({ onDone }: { onDone: () => void }) {
  const [word, setWord] = useState('')
  const [translation, setTranslation] = useState('')
  const [example, setExample] = useState('')
  const [pending, start] = useTransition()

  function add(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const res = await addOwnWord({ word, translation, example })
      if (!res.ok) { toast.error(res.error); return }
      toast.success(`«${word.trim()}» у словнику`)
      setWord(''); setTranslation(''); setExample('')
    })
  }

  const input = 'w-full rounded-xl bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-violet-400 focus:bg-white outline-none px-3.5 py-2.5 text-sm transition'

  return (
    <form onSubmit={add} className="bg-white rounded-[24px] ring-1 ring-slate-200 p-5 sm:p-6 space-y-3 shadow-sm">
      <p className="font-bold text-slate-800">Нове слово</p>
      <div className="grid sm:grid-cols-2 gap-2.5">
        <input value={word} onChange={e => setWord(e.target.value)} maxLength={80} placeholder="Слово англійською" aria-label="Слово" className={`${input} font-semibold`} autoFocus />
        <input value={translation} onChange={e => setTranslation(e.target.value)} maxLength={200} placeholder="Переклад чи пояснення" aria-label="Переклад" className={input} />
      </div>
      <input value={example} onChange={e => setExample(e.target.value)} maxLength={300} placeholder="Приклад речення (необов’язково)" aria-label="Приклад" className={input} />
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="submit" disabled={pending || !word.trim() || !translation.trim()}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50">
          <Plus className="w-4 h-4" /> Додати
        </button>
        <button type="button" onClick={onDone} className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:text-slate-800">
          Готово
        </button>
      </div>
    </form>
  )
}

/** «завтра», «через 3 дні». */
export function whenUk(days: number): string {
  if (days <= 0) return 'сьогодні'
  if (days === 1) return 'завтра'
  const m10 = days % 10, m100 = days % 100
  const w = m10 === 1 && m100 !== 11 ? 'день' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'дні' : 'днів'
  return `через ${days} ${w}`
}

/** Where the word is on its way: «Нове», «Етап 2 з 5 · завтра», «Вивчено». */
function stageLabel(w: MyWord, now: Date): string {
  if (w.known) return 'Вивчено'
  if (w.step === undefined) return 'Вчу'
  if (!w.step) return w.dueAt && daysUntil(new Date(w.dueAt), now) > 0 ? `Повторення ${whenUk(daysUntil(new Date(w.dueAt), now))}` : 'Нове · можна тренувати'
  const when = w.dueAt ? daysUntil(new Date(w.dueAt), now) : 0
  return `Етап ${w.step} з ${MAX_STEP} · ${when > 0 ? whenUk(when) : 'пора повторити'}`
}

function WordCard({ w, now }: { w: MyWord; now: Date }) {
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const d = vocabDisplay(w)
  const stage = stageOf(w)
  const hasMore = !!(d.note || w.example)
  return (
    <li
      className={`group relative bg-white rounded-2xl ring-1 transition-shadow hover:shadow-md ${
        w.known ? 'ring-emerald-200 bg-emerald-50/30' : 'ring-slate-200/80'
      } ${pending ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start gap-2 px-3.5 pt-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0">
            <p className="font-extrabold tracking-tight text-slate-900 break-words leading-tight">{w.word}</p>
            <SpeakButton word={w.word} audioUrl={w.audioUrl} size="sm" className="shrink-0" />
            {w.phrase && <span className="shrink-0 text-[10px] font-semibold px-1.5 py-px rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200">фраза</span>}
          </div>
          <p className="text-sm font-semibold text-violet-700 leading-snug mt-0.5">{d.main}</p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0 -mr-1">
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => { if (!(await setWordKnown(w.id, !w.known)).ok) toast.error('Не вдалося зберегти') })}
            className={`p-1.5 rounded-lg transition-colors ${w.known ? 'text-emerald-600 bg-emerald-100 hover:bg-emerald-200' : 'text-slate-300 hover:text-emerald-600 hover:bg-emerald-50'}`}
            aria-pressed={w.known}
            aria-label={w.known ? `${w.word}: повернути у «Вчу»` : `${w.word}: позначити «Знаю»`}
            title={w.known ? 'Знаю · натисніть, щоб повернути у «Вчу»' : 'Позначити «Знаю»'}
          >
            <Check className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => { if (!(await deleteMyWord(w.id)).ok) toast.error('Не вдалося видалити') })}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition"
            aria-label={`Видалити ${w.word}`}
            title="Видалити"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      {open && hasMore && (
        <div className="px-3.5">
          {d.note && <p className="text-sm text-slate-500 leading-snug mt-1">{d.note}</p>}
          {w.example && <Example text={w.example} word={w.word} className="text-sm !mt-2" />}
        </div>
      )}
      <div className="flex items-center gap-2 px-3.5 pb-2.5 pt-2">
        <span className="flex gap-0.5" aria-hidden>
          {Array.from({ length: MAX_STEP }, (_, i) => (
            <span key={i} className={`h-1.5 w-4 rounded-full ${i < stage ? (w.known ? 'bg-emerald-400' : 'bg-violet-500') : 'bg-slate-200'}`} />
          ))}
        </span>
        <span className={`text-[11px] font-medium truncate ${w.known ? 'text-emerald-700' : 'text-slate-500'}`}>{stageLabel(w, now)}</span>
        {hasMore && (
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
            className="ml-auto shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-400 hover:text-violet-700">
            {open ? 'Менше' : 'Приклад'} <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
    </li>
  )
}
