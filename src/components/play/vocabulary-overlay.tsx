'use client'

import type { ReactNode } from 'react'
import { BookOpen, Check, Plus, X } from 'lucide-react'
import { highlightSegments, vocabDisplay, VOCAB_UI_LANG, type VocabEntry } from '@/lib/lesson-vocabulary'

/**
 * The lesson's words (111) over the live lesson: the host shows them to
 * everyone with «Vocabulary» or the words step (115); students get them only
 * from that broadcast (never in the page), so they can't look them up before
 * the host decides. Word cards in large type, so it also works shared on a
 * Zoom screen.
 */
export function VocabularyOverlay({
  entries,
  title,
  closeLabel,
  onClose,
  lang = VOCAB_UI_LANG,
  chrome = 'uk',
  myWords,
  signInHint = false,
  primaryAction,
  tip,
}: {
  entries: VocabEntry[]
  title: string
  closeLabel: string
  onClose: () => void
  /** Which translation the cards show first. */
  lang?: string
  /** Language of the window's own small text: students 'uk', the host 'en'. */
  chrome?: 'uk' | 'en'
  /** A signed-in student: «＋ Add to My Vocabulary» per word and «Add all» (112). */
  myWords?: { saved: Set<string>; busy: boolean; onAdd: (entries: VocabEntry[]) => void }
  /** A guest in the live lesson: say that signing in lets them save words. */
  signInHint?: boolean
  /** The host's words step (115): «Next activity →» next to close. */
  primaryAction?: { label: string; hint?: string; onClick: () => void; disabled?: boolean }
  /** The host's tip card (lib/host-tips.ts), above the window. */
  tip?: ReactNode
}) {
  const notSaved = myWords ? entries.filter(e => !myWords.saved.has(e.word.toLowerCase())) : []
  const savedCount = myWords ? entries.length - notSaved.length : 0
  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col gap-3">
      {tip}
      <div className="w-full max-w-5xl min-h-0 rounded-[28px] shadow-2xl shadow-violet-950/40 flex flex-col overflow-hidden bg-slate-50 ring-1 ring-white/10">
        {/* Header */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-violet-700 via-violet-600 to-fuchsia-600 text-white">
          <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 left-1/3 w-72 h-40 rounded-full bg-fuchsia-300/20 blur-3xl" />
          <div className="relative flex flex-wrap items-center gap-x-4 gap-y-3 px-5 sm:px-7 py-5">
            <span className="w-11 h-11 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-[12rem]">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">{title}</h2>
              <p className="text-sm text-violet-100/90 mt-0.5">
                {entries.length} {wordsLabel(entries.length, chrome)}
                {myWords && savedCount > 0 && <> · у My Vocabulary: {savedCount}</>}
              </p>
              {!myWords && signInHint && (
                <p className="text-xs text-violet-100/90 mt-1">
                  <a href="/start/login" target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-2">
                    Sign in as a student
                  </a>
                  {' '}to add words to My Vocabulary.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {myWords && notSaved.length > 1 && (
                <button
                  type="button"
                  disabled={myWords.busy}
                  onClick={() => myWords.onAdd(notSaved)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl bg-white text-violet-700 hover:bg-violet-50 shadow-sm disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" /> <span className="sm:hidden">Add all</span><span className="hidden sm:inline">Add all to My Vocabulary</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl bg-white/10 ring-1 ring-white/30 hover:bg-white/20"
              >
                <X className="w-4 h-4" /> {closeLabel}
              </button>
              {primaryAction && (
                <button
                  type="button"
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                  title={primaryAction.hint}
                  className="inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-xl bg-white text-violet-700 hover:bg-violet-50 shadow-sm disabled:opacity-60"
                >
                  {primaryAction.label}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Word cards */}
        <ul className="overflow-y-auto p-3 sm:p-5 grid gap-2.5 sm:gap-3 md:grid-cols-2 content-start">
          {entries.map((e, i) => {
            const d = vocabDisplay(e, lang)
            const saved = myWords?.saved.has(e.word.toLowerCase()) ?? false
            return (
              <li
                key={i}
                className={`relative bg-white rounded-2xl px-4 py-3 ring-1 transition-shadow hover:shadow-md ${
                  saved ? 'ring-emerald-200' : 'ring-slate-200/80'
                }`}
              >
                <span aria-hidden className={`absolute left-0 top-3.5 bottom-3.5 w-1 rounded-r-full ${saved ? 'bg-emerald-400' : 'bg-gradient-to-b from-violet-500 to-fuchsia-500'}`} />
                <div className="flex items-start gap-2.5">
                  <span className="mt-1 text-[11px] font-bold tabular-nums text-slate-300 w-5 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <p className="text-xl font-extrabold tracking-tight text-slate-900 break-words leading-tight">{e.word}</p>
                      <p className="text-base font-semibold text-violet-700 leading-snug">{d.main}</p>
                    </div>
                    {d.note && <p className="mt-0.5 text-sm text-slate-500 leading-snug">{d.note}</p>}
                    {e.example && <Example text={e.example} word={e.word} className="!mt-2 !text-sm !py-1.5" />}
                    {myWords && (
                      <div className="mt-2">
                        {saved ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                            <Check className="w-3.5 h-3.5" /> In My Vocabulary
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={myWords.busy}
                            onClick={() => myWords.onAdd([e])}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-violet-50 text-violet-700 hover:bg-violet-100 ring-1 ring-violet-200 disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add to My Vocabulary
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      </div>
    </div>
  )
}

/** The example with the word itself highlighted (shared with My Vocabulary). */
export function Example({ text, word, className = '' }: { text: string; word: string; className?: string }) {
  return (
    <p className={`mt-3 text-[15px] text-slate-600 leading-relaxed bg-slate-50 rounded-xl px-3 py-2 border-l-2 border-violet-200 ${className}`}>
      {highlightSegments(text, word).map((s, k) => s.hit
        ? <mark key={k} className="bg-violet-100 text-violet-800 font-semibold rounded px-0.5">{s.text}</mark>
        : <span key={k}>{s.text}</span>)}
    </p>
  )
}

function wordsLabel(n: number, chrome: 'uk' | 'en'): string {
  if (chrome === 'en') return n === 1 ? 'word' : 'words'
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'слово'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'слова'
  return 'слів'
}
