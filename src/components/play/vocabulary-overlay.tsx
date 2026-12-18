'use client'

import { BookOpen, X } from 'lucide-react'
import { vocabDisplay, VOCAB_UI_LANG, type VocabEntry } from '@/lib/lesson-vocabulary'

/**
 * The lesson's words (111) over the live lesson: the host shows them to
 * everyone with «Vocabulary»; students get them only from that broadcast
 * (never in the page), so they can't look them up before the host decides.
 * Large type, so it also works shared on a Zoom screen.
 */
export function VocabularyOverlay({
  entries,
  title,
  closeLabel,
  onClose,
  lang = VOCAB_UI_LANG,
}: {
  entries: VocabEntry[]
  title: string
  closeLabel: string
  onClose: () => void
  lang?: string
}) {
  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-3xl max-h-[90vh] bg-white text-slate-800 rounded-3xl shadow-2xl flex flex-col">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100 shrink-0">
          <BookOpen className="w-5 h-5 text-violet-600" />
          <h2 className="text-lg font-bold flex-1">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-600"
          >
            <X className="w-4 h-4" /> {closeLabel}
          </button>
        </div>
        <ul className="overflow-y-auto px-6 py-2 divide-y divide-slate-100">
          {entries.map((e, i) => {
            const d = vocabDisplay(e, lang)
            return (
              <li key={i} className="py-3 grid sm:grid-cols-[minmax(8rem,14rem)_1fr] gap-x-6 gap-y-0.5">
                <p className="text-xl font-bold text-violet-700 break-words">{e.word}</p>
                <div className="min-w-0">
                  <p className="text-lg text-slate-800">{d.main}</p>
                  {d.note && <p className="text-sm text-slate-500">{d.note}</p>}
                  {e.example && <p className="text-sm italic text-slate-500 mt-1">{e.example}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
