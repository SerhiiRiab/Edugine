'use client'

import { useState, type ReactNode } from 'react'
import { SpeakButton } from '@/components/vocab/speak-button'
import { BookOpen, Check, ChevronDown, Plus, X } from 'lucide-react'
import { highlightSegments, isPhrase, vocabDisplay, VOCAB_UI_LANG, type VocabEntry } from '@/lib/lesson-vocabulary'

/**
 * The lesson's words (111) over the live lesson: the host shows them to
 * everyone with «Vocabulary» or the words step (115); students get them only
 * from that broadcast (never in the page), so they can't look them up before
 * the host decides. Compact rows (word · translation · add); a tap shows the
 * meaning and the example, «Show details» opens them all.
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
  live,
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
  /** The host: a small «live» badge next to the title (students see the words now). */
  live?: string
}) {
  const notSaved = myWords ? entries.filter(e => !myWords.saved.has(e.word.toLowerCase())) : []
  const savedCount = myWords ? entries.length - notSaved.length : 0
  // Compact by default (owner, 2026-12-26): word + translation; a tap opens the rest.
  const [openRows, setOpenRows] = useState<Set<number>>(new Set())
  const [allOpen, setAllOpen] = useState(false)
  const hasDetails = entries.some(e => vocabDisplay(e, lang).note || e.example)
  const toggle = (i: number) => {
    if (allOpen) { setAllOpen(false); setOpenRows(new Set(entries.map((_, k) => k).filter(k => k !== i))); return }
    setOpenRows(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })
  }
  const indexed = entries.map((e, i) => ({ e, i }))
  const words = indexed.filter(x => !isPhrase(x.e))
  const phrases = indexed.filter(x => isPhrase(x.e))
  const tile = (e: VocabEntry, i: number, phrase: boolean) => {
              const d = vocabDisplay(e, lang)
              const saved = myWords?.saved.has(e.word.toLowerCase()) ?? false
              const more = !!(d.note || e.example)
              const open = allOpen || openRows.has(i)
              return (
                <li
                  key={i}
                  className={`rounded-2xl bg-white ring-1 transition-all ${open && !allOpen ? 'col-span-full' : ''} ${
                    open ? 'ring-violet-200 shadow-md shadow-violet-500/5' : saved ? 'ring-emerald-200' : 'ring-slate-200/70 hover:ring-violet-200 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-1 pl-1.5 pr-2 py-2">
                    <SpeakButton word={e.word} audioUrl={e.audio_url} />
                    <button
                      type="button"
                      disabled={!more}
                      onClick={() => toggle(i)}
                      aria-expanded={more ? open : undefined}
                      title={more ? (chrome === 'en' ? 'Meaning and example' : 'Пояснення й приклад') : undefined}
                      className="flex-1 min-w-0 text-left disabled:cursor-default"
                    >
                      <span className={`block text-[17px] font-bold tracking-tight text-slate-900 leading-tight ${phrase ? '' : 'truncate'}`}>{e.word}</span>
                      <span className={`block text-sm leading-snug text-slate-500 ${open || phrase ? '' : 'truncate'}`}>{d.main}</span>
                    </button>
                    {myWords && (saved ? (
                      <span className="shrink-0 w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center" title="In My Vocabulary" aria-label="In My Vocabulary">
                        <Check className="w-4 h-4" strokeWidth={3} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={myWords.busy}
                        onClick={() => myWords.onAdd([e])}
                        title="Add to My Vocabulary"
                        aria-label={`Add ${e.word} to My Vocabulary`}
                        className="shrink-0 w-8 h-8 rounded-full ring-1 ring-violet-200 text-violet-600 bg-white hover:bg-violet-600 hover:text-white hover:ring-violet-600 flex items-center justify-center transition-colors disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" strokeWidth={2.5} />
                      </button>
                    ))}
                  </div>
                  {more && open && (
                    <div className="px-3.5 pb-3 pt-0.5 space-y-1.5 border-t border-slate-100 mx-1.5">
                      {d.note && <p className="pt-2 text-sm text-slate-600 leading-snug">{d.note}</p>}
                      {e.example && <Example text={e.example} word={e.word} className="!mt-0 !text-sm !py-1.5" />}
                    </div>
                  )}
                </li>
              )
  }

  return (
    <div
      className="play-keep fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col gap-3">
        {tip}
        <div className="min-h-0 flex flex-col overflow-hidden rounded-3xl bg-white shadow-2xl shadow-black/30">
          {/* Header */}
          <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-3 px-5 sm:px-6 py-4 border-b border-slate-100">
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-violet-500/30">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-[10rem]">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">{title}</h2>
                {live && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <span className="relative flex w-2 h-2"><span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" /><span className="relative w-2 h-2 rounded-full bg-emerald-500" /></span>
                    {live}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 mt-0.5">
                {phrases.length && words.length
                  ? `${words.length} ${wordsLabel(words.length, chrome)} · ${phrases.length} ${phrasesLabel(phrases.length, chrome)}`
                  : phrases.length
                    ? `${phrases.length} ${phrasesLabel(phrases.length, chrome)}`
                    : `${entries.length} ${wordsLabel(entries.length, chrome)}`}
                {myWords && savedCount > 0 && <> · <span className="text-emerald-600 font-medium">у My Vocabulary: {savedCount}</span></>}
              </p>
              {!myWords && signInHint && (
                <p className="text-xs text-slate-500 mt-1">
                  <a href="/start/login" target="_blank" rel="noopener noreferrer" className="font-semibold text-violet-700 underline underline-offset-2">
                    Sign in as a student
                  </a>
                  {' '}to add words to My Vocabulary.
                </p>
              )}
            </div>
            <div className="order-last w-full sm:order-none sm:w-auto flex flex-wrap items-center gap-2">
              {hasDetails && (
                <button
                  type="button"
                  onClick={() => { setAllOpen(v => !v); setOpenRows(new Set()) }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform ${allOpen ? 'rotate-180' : ''}`} />
                  {chrome === 'en' ? (allOpen ? 'Hide details' : 'Show details') : (allOpen ? 'Сховати пояснення' : 'Усі пояснення')}
                </button>
              )}
              {myWords && notSaved.length > 1 && (
                <button
                  type="button"
                  disabled={myWords.busy}
                  onClick={() => myWords.onAdd(notSaved)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl bg-violet-600 text-white hover:bg-violet-500 shadow-sm shadow-violet-600/30 disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" /> <span className="sm:hidden">Add all</span><span className="hidden sm:inline">Add all to My Vocabulary</span>
                </button>
              )}
              {primaryAction && (
                <button
                  type="button"
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                  title={primaryAction.hint}
                  className="inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-xl bg-violet-600 text-white hover:bg-violet-500 shadow-sm shadow-violet-600/30 disabled:opacity-60"
                >
                  {primaryAction.label}
                </button>
              )}
            </div>
              <button
                type="button"
                aria-label={closeLabel}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" /> <span className="hidden sm:inline">{closeLabel}</span>
              </button>
          </div>

          {/* Word tiles: word, translation under it, 🔊 and add. A tap opens the
              meaning and the example across the whole row (no gaps). Useful
              phrases (kind 'phrase') get their own block below, wider tiles. */}
          <div className="overflow-y-auto p-3 sm:p-4 bg-slate-50/70 space-y-3">
            {words.length > 0 && phrases.length > 0 && <SectionTitle>{chrome === 'en' ? 'Words' : 'Слова'}</SectionTitle>}
            {words.length > 0 && (
              <ul className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 grid-flow-row-dense gap-2 sm:gap-2.5">
                {words.map(({ e, i }) => tile(e, i, false))}
              </ul>
            )}
            {phrases.length > 0 && (
              <>
                <SectionTitle>{chrome === 'en' ? 'Useful phrases' : 'Корисні фрази'}</SectionTitle>
                <ul className="grid grid-cols-1 md:grid-cols-2 grid-flow-row-dense gap-2 sm:gap-2.5">
                  {phrases.map(({ e, i }) => tile(e, i, true))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400">{children}</h3>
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

function phrasesLabel(n: number, chrome: 'uk' | 'en'): string {
  if (chrome === 'en') return n === 1 ? 'phrase' : 'phrases'
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'фраза'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'фрази'
  return 'фраз'
}

function wordsLabel(n: number, chrome: 'uk' | 'en'): string {
  if (chrome === 'en') return n === 1 ? 'word' : 'words'
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'слово'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'слова'
  return 'слів'
}
