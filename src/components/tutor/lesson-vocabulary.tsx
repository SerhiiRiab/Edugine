'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { updateLessonVocabulary, updateLessonVocabularyAfter } from '@/lib/actions/lessons'
import { parseVocabularyLines, VOCAB_LIMITS, VOCAB_UI_LANG, type VocabEntry } from '@/lib/lesson-vocabulary'

/** `uk` = the translation column; other languages ride along untouched. */
type Row = { key: number; word: string; meaning: string; example: string; uk: string; other: Record<string, string> }

let nextKey = 1
const toRow = (e: VocabEntry): Row => {
  const { [VOCAB_UI_LANG]: uk = '', ...other } = e.translations ?? {}
  return { key: nextKey++, word: e.word, meaning: e.meaning, example: e.example ?? '', uk, other }
}
const complete = (r: Row) => r.word.trim() !== '' && r.meaning.trim() !== ''
const blank = (r: Row) => !r.word.trim() && !r.meaning.trim() && !r.example.trim() && !r.uk.trim()

/**
 * «Lesson vocabulary» in the lesson editor (111): word, meaning (simple
 * English), Ukrainian translation, optional example; add, remove, reorder,
 * or paste lines «word | meaning | example». Saved on blur / each change;
 * a row is saved once it has both a word and a meaning.
 */
export function LessonVocabulary({
  lessonId,
  initial,
  initialAfter = null,
  activityTitles = [],
  onSaving,
  onSaved,
  onError,
}: {
  lessonId: string
  initial: VocabEntry[]
  /** After which activity the live lesson shows the words (115); null = setting hidden. */
  initialAfter?: number | null
  activityTitles?: string[]
  onSaving: () => void
  onSaved: () => void
  onError: () => void
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.map(toRow))
  const [paste, setPaste] = useState('')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [after, setAfter] = useState<number | null>(initialAfter)

  function changeAfter(value: number) {
    setAfter(value)
    onSaving()
    updateLessonVocabularyAfter(lessonId, value)
      .then(res => {
        if (res.ok) onSaved()
        else { onError(); toast.error('Could not save where the words appear') }
      })
      .catch(() => { onError(); toast.error('Could not save where the words appear') })
  }

  function persist(next: Row[]) {
    const entries = next.filter(complete).map(r => ({
      word: r.word, meaning: r.meaning, example: r.example,
      translations: { ...r.other, [VOCAB_UI_LANG]: r.uk },
    }))
    onSaving()
    updateLessonVocabulary(lessonId, entries)
      .then((res) => {
        if (!res.ok) {
          onError()
          toast.error(res.errors[0] ?? 'Could not save the vocabulary')
          return
        }
        res.warnings.forEach(w => toast.warning(w))
        onSaved()
      })
      .catch(() => {
        onError()
        toast.error('Could not save the vocabulary')
      })
  }

  function change(next: Row[], save = true) {
    setRows(next)
    if (save) persist(next)
  }

  function edit(key: number, field: 'word' | 'meaning' | 'example' | 'uk', value: string) {
    setRows(rs => rs.map(r => (r.key === key ? { ...r, [field]: value } : r)))
  }

  function move(i: number, d: -1 | 1) {
    const j = i + d
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j], next[i]]
    change(next)
  }

  function add() {
    if (rows.length >= VOCAB_LIMITS.words) { toast.error(`Up to ${VOCAB_LIMITS.words} words`); return }
    change([...rows, { key: nextKey++, word: '', meaning: '', example: '', uk: '', other: {} }], false)
  }

  function addPasted() {
    const r = parseVocabularyLines(paste)
    if (r.errors.length) { toast.error(r.errors[0]); return }
    if (!r.entries.length) return
    const kept = rows.filter(x => !blank(x))
    if (kept.length + r.entries.length > VOCAB_LIMITS.words) { toast.error(`Up to ${VOCAB_LIMITS.words} words`); return }
    change([...kept, ...r.entries.map(toRow)])
    setPaste('')
    setPasteOpen(false)
  }

  const input = 'w-full bg-transparent border-b border-slate-200 focus:border-violet-400 outline-none text-sm py-1 placeholder:text-slate-300'

  return (
    <div className="mb-8 p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Lesson vocabulary</p>
        <p className="text-xs text-slate-400 tabular-nums">{rows.filter(complete).length}/{VOCAB_LIMITS.words}</p>
      </div>
      <p className="text-xs text-slate-400">
        The lesson&apos;s key words. Meaning = a short explanation in simple English; Ukrainian = the translation students see first.
        In the live lesson they get their own step (below), and the Vocabulary button shows them any time.
      </p>
      {after !== null && (
        <label className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span>Show the words to students</span>
          <select
            value={after > activityTitles.length - 1 && after > 0 ? Math.max(activityTitles.length - 1, 0) : after}
            onChange={e => changeAfter(Number(e.target.value))}
            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 max-w-full"
          >
            {activityTitles.slice(0, -1).map((t, i) => (
              <option key={i} value={i + 1}>
                after activity {i + 1}{i === 0 ? ' (warm-up)' : ''}{t ? ` — ${t.length > 50 ? `${t.slice(0, 50)}…` : t}` : ''}
              </option>
            ))}
            <option value={0}>not automatically (Vocabulary button only)</option>
          </select>
        </label>
      )}

      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.key} className="flex items-start gap-2">
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-[1fr_1.3fr_1.2fr_1.6fr] gap-x-3 gap-y-1">
                <input
                  value={r.word}
                  maxLength={VOCAB_LIMITS.word}
                  onChange={e => edit(r.key, 'word', e.target.value)}
                  onBlur={() => persist(rows)}
                  placeholder="word"
                  aria-label={`Word ${i + 1}`}
                  className={`${input} font-medium text-slate-800`}
                />
                <input
                  value={r.meaning}
                  maxLength={VOCAB_LIMITS.meaning}
                  onChange={e => edit(r.key, 'meaning', e.target.value)}
                  onBlur={() => persist(rows)}
                  placeholder="meaning"
                  aria-label={`Meaning ${i + 1}`}
                  className={`${input} text-slate-700`}
                />
                <input
                  value={r.uk}
                  maxLength={VOCAB_LIMITS.meaning}
                  onChange={e => edit(r.key, 'uk', e.target.value)}
                  onBlur={() => persist(rows)}
                  placeholder="Ukrainian"
                  aria-label={`Ukrainian ${i + 1}`}
                  className={`${input} text-slate-700`}
                />
                <input
                  value={r.example}
                  maxLength={VOCAB_LIMITS.example}
                  onChange={e => edit(r.key, 'example', e.target.value)}
                  onBlur={() => persist(rows)}
                  placeholder="example (optional)"
                  aria-label={`Example ${i + 1}`}
                  className={`${input} text-slate-500 italic`}
                />
                {!complete(r) && !blank(r) && (
                  <p className="sm:col-span-4 text-xs text-amber-600">Needs a word and a meaning to be saved.</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-0.5 pt-1 text-slate-400">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1 rounded hover:bg-slate-100 disabled:opacity-30" aria-label="Move up">
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className="p-1 rounded hover:bg-slate-100 disabled:opacity-30" aria-label="Move down">
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => change(rows.filter(x => x.key !== r.key))} className="p-1 rounded hover:bg-red-50 hover:text-red-500" aria-label="Remove">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-3 text-sm">
        <button type="button" onClick={add} className="inline-flex items-center gap-1 font-medium text-violet-700 hover:underline">
          <Plus className="w-4 h-4" /> Add word
        </button>
        <button type="button" onClick={() => setPasteOpen(o => !o)} className="font-medium text-slate-500 hover:text-violet-700 hover:underline">
          Paste lines
        </button>
      </div>

      {pasteOpen && (
        <div className="space-y-2">
          <textarea
            value={paste}
            onChange={e => setPaste(e.target.value)}
            rows={4}
            placeholder={'commute | the trip to work every day | My commute takes an hour. | поїздка на роботу\nrun late | to be late | | запізнюватися'}
            className="w-full rounded-xl border border-slate-200 focus:border-violet-400 outline-none p-3 text-sm font-mono placeholder:text-slate-300"
          />
          <p className="text-xs text-slate-400">One word per line: word | meaning | example | Ukrainian (example and Ukrainian are optional). Added after the words above.</p>
          <button type="button" onClick={addPasted} className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold">
            Add
          </button>
        </div>
      )}
    </div>
  )
}
