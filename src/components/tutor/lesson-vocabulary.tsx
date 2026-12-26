'use client'

import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, BookOpen, ChevronDown, Plus, X } from 'lucide-react'
import { updateLessonVocabulary } from '@/lib/actions/lessons'
import { isPhrase, parseVocabularyLines, VOCAB_LIMITS, VOCAB_UI_LANG, type VocabEntry } from '@/lib/lesson-vocabulary'

/** `uk` = the translation column; other languages ride along untouched. */
type Row = { key: number; word: string; meaning: string; example: string; uk: string; other: Record<string, string>; phrase: boolean }

let nextKey = 1
const toRow = (e: VocabEntry): Row => {
  const { [VOCAB_UI_LANG]: uk = '', ...other } = e.translations ?? {}
  return { key: nextKey++, word: e.word, meaning: e.meaning, example: e.example ?? '', uk, other, phrase: isPhrase(e) }
}
const complete = (r: Row) => r.word.trim() !== '' && r.meaning.trim() !== ''
const blank = (r: Row) => !r.word.trim() && !r.meaning.trim() && !r.example.trim() && !r.uk.trim()

/**
 * «Lesson vocabulary» in the lesson editor (111): word, meaning (simple
 * English), translation, optional example; add, remove, reorder,
 * or paste lines «word | meaning | example». Saved on blur / each change;
 * a row is saved once it has both a word and a meaning.
 *
 * Rendered as a collapsed «Lesson words» card inside the editor's activity
 * list, where the live lesson shows the words (115); the editor owns
 * `after` and saves it (drag the card, or the select inside).
 */
export function LessonVocabulary({
  lessonId,
  initial,
  onWordsSaved,
  open,
  onOpenChange,
  after,
  onAfterChange,
  activityTitles = [],
  dragHandle,
  onSaving,
  onSaved,
  onError,
}: {
  lessonId: string
  initial: VocabEntry[]
  /** The saved words, so the editor can remount the card with them. */
  onWordsSaved?: (entries: VocabEntry[]) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  /** After which activity the live lesson shows the words (115); null = setting hidden. */
  after: number | null
  onAfterChange: (value: number) => void
  activityTitles?: string[]
  /** The drag grip when the card sits in the activity list. */
  dragHandle?: ReactNode
  onSaving: () => void
  onSaved: () => void
  onError: () => void
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.map(toRow))
  const [paste, setPaste] = useState('')
  const [pasteOpen, setPasteOpen] = useState(false)

  function persist(next: Row[]) {
    const entries = next.filter(complete).map(r => ({
      word: r.word, meaning: r.meaning, example: r.example,
      translations: { ...r.other, [VOCAB_UI_LANG]: r.uk },
      ...(r.phrase ? { kind: 'phrase' as const } : {}),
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
        onWordsSaved?.(entries)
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

  function add(phrase = false) {
    const have = rows.filter(r => r.phrase === phrase).length
    const max = phrase ? VOCAB_LIMITS.phrases : VOCAB_LIMITS.words
    if (have >= max) { toast.error(`Up to ${max} ${phrase ? 'phrases' : 'words'}`); return }
    change([...rows, { key: nextKey++, word: '', meaning: '', example: '', uk: '', other: {}, phrase }], false)
  }

  function toggleKind(key: number) {
    change(rows.map(r => (r.key === key ? { ...r, phrase: !r.phrase } : r)))
  }

  function addPasted() {
    const r = parseVocabularyLines(paste)
    if (r.errors.length) { toast.error(r.errors[0]); return }
    if (!r.entries.length) return
    const kept = rows.filter(x => !blank(x))
    const all = [...kept.map(x => x.phrase), ...r.entries.map(isPhrase)]
    if (all.filter(x => !x).length > VOCAB_LIMITS.words || all.filter(Boolean).length > VOCAB_LIMITS.phrases) {
      toast.error(`Up to ${VOCAB_LIMITS.words} words and ${VOCAB_LIMITS.phrases} phrases`); return
    }
    change([...kept, ...r.entries.map(toRow)])
    setPaste('')
    setPasteOpen(false)
  }

  const input = 'w-full bg-transparent border-b border-slate-200 focus:border-violet-400 outline-none text-sm py-1 placeholder:text-slate-300'

  const count = rows.filter(complete).length
  const phraseCount = rows.filter(r => complete(r) && r.phrase).length
  const wordCount = count - phraseCount
  const slots = Math.max(activityTitles.length - 1, 0)
  const where = after === null ? null
    : after > 0 && slots > 0 ? `Shown after activity ${Math.min(after, slots)}`
    : 'Not in the lesson flow — Vocabulary button only'

  return (
    <div className={`rounded-2xl border-2 bg-white transition-colors ${open ? 'border-violet-200 shadow-sm' : 'border-dashed border-violet-200 hover:border-violet-300'}`}>
      <div className="flex items-center gap-3 p-4">
        {dragHandle}
        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white flex items-center justify-center shrink-0">
          <BookOpen className="w-3.5 h-3.5" />
        </span>
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          className="flex-1 min-w-0 flex items-center gap-2.5 flex-wrap text-left"
        >
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-violet-50 text-violet-700 border-violet-200 shrink-0">
            Lesson words
          </span>
          <span className={`text-sm font-semibold ${count ? 'text-slate-700' : 'text-amber-600'}`}>
            {count
              ? `${wordCount} ${wordCount === 1 ? 'word' : 'words'}${phraseCount ? ` · ${phraseCount} ${phraseCount === 1 ? 'phrase' : 'phrases'}` : ''}`
              : 'No words yet'}
          </span>
          {where && <span className="text-xs text-slate-400">{where}</span>}
        </button>
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-violet-300 hover:bg-violet-50 text-slate-500 hover:text-violet-700 text-xs font-semibold shrink-0"
        >
          {open ? 'Hide' : 'Edit words'}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
      <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs text-slate-400">
          The lesson&apos;s key words and useful phrases (mark a row «Phrase»: students see phrases in their own block). Meaning = a short explanation in simple English; Translation = what students see first.
          In the live lesson they get their own step — drag this card to move it — and the Vocabulary button shows them any time.
        </p>
        <p className="text-xs text-slate-400 tabular-nums shrink-0">{wordCount}/{VOCAB_LIMITS.words} words · {phraseCount}/{VOCAB_LIMITS.phrases} phrases</p>
      </div>
      {after !== null && (
        <label className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span>Show the words to students</span>
          <select
            value={after > slots && after > 0 ? slots : after}
            onChange={e => onAfterChange(Number(e.target.value))}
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
                  placeholder={r.phrase ? 'phrase' : 'word'}
                  aria-label={`${r.phrase ? 'Phrase' : 'Word'} ${i + 1}`}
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
                  placeholder="translation"
                  aria-label={`Translation ${i + 1}`}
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
                <button
                  type="button"
                  onClick={() => toggleKind(r.key)}
                  title={r.phrase ? 'A useful phrase — click to make it a word' : 'A word — click to make it a phrase'}
                  className={`mr-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${r.phrase ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-violet-300'}`}
                >
                  {r.phrase ? 'Phrase' : 'Word'}
                </button>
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
        <button type="button" onClick={() => add(false)} className="inline-flex items-center gap-1 font-medium text-violet-700 hover:underline">
          <Plus className="w-4 h-4" /> Add word
        </button>
        <button type="button" onClick={() => add(true)} className="inline-flex items-center gap-1 font-medium text-amber-700 hover:underline">
          <Plus className="w-4 h-4" /> Add phrase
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
            placeholder={'commute | the trip to work every day | My commute takes an hour. | поїздка на роботу\nphrase: I\'m running late | I will be late | Sorry, I\'m running late! | я запізнююся'}
            className="w-full rounded-xl border border-slate-200 focus:border-violet-400 outline-none p-3 text-sm font-mono placeholder:text-slate-300"
          />
          <p className="text-xs text-slate-400">One per line: word | meaning | example | translation (example and translation are optional); start a line with «phrase:» for a useful phrase. Added after the rows above.</p>
          <button type="button" onClick={addPasted} className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold">
            Add
          </button>
        </div>
      )}
      </div>
      )}
    </div>
  )
}
