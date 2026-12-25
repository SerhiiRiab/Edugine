'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Ear } from 'lucide-react'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { isLessonImageUrl } from '@/lib/lesson-images'
import { AudioPlayButton } from '@/components/play/audio-play-button'

export interface SheetQuestion { question: string; options: string[]; correctIndex: number }
export interface SheetBlock {
  key: string
  label: string
  audio_url?: string
  image_url?: string
  /** What the recording says — shown to the host only, under the screen. */
  script?: string
  questions?: SheetQuestion[]
  /** Listen & Type: the phrase students type (or build from tiles). */
  typed?: { answer: string; tiles?: boolean }
}

/** Listening tasks in the host's «Student view» phone: the student's screen
 *  for one recording at a time (‹ › to browse — each student is on their own
 *  one), the recording playable, the right option marked for the host. */
export function ListeningStudentPreview({ blocks, activityKey }: { blocks: SheetBlock[]; activityKey: string }) {
  const [n, setN] = useState(0)
  useEffect(() => { setN(0) }, [activityKey])
  const b = blocks[Math.min(n, blocks.length - 1)]
  if (!b) return <p className="p-6 text-sm text-slate-400">No tasks in this activity.</p>
  return (
    <div className="flex-1 flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-900">
        <button type="button" onClick={() => setN(i => Math.max(0, i - 1))} disabled={n === 0} aria-label="Previous"
          className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-30"><ChevronLeft className="w-4 h-4" /></button>
        <span className="text-xs font-semibold text-slate-300">{b.label} · {n + 1} of {blocks.length}</span>
        <button type="button" onClick={() => setN(i => Math.min(blocks.length - 1, i + 1))} disabled={n >= blocks.length - 1} aria-label="Next"
          className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-30"><ChevronRight className="w-4 h-4" /></button>
      </div>
      <div key={b.key} className="flex-1 px-4 py-4 space-y-4">
        {isLessonImageUrl(b.image_url) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.image_url} alt="" className="w-full max-h-40 object-cover rounded-2xl" />
        )}
        {isLessonAudioUrl(b.audio_url) ? (
          <AudioPlayButton url={b.audio_url} lang="en" />
        ) : (
          <div className="flex items-center gap-2 rounded-2xl border border-sky-700 bg-sky-900/30 px-4 py-4 text-sky-200 text-sm font-semibold">
            <Ear className="w-5 h-5 shrink-0" /> Listen to your teacher.
          </div>
        )}
        {b.typed && (
          <div className="space-y-2">
            <p className="text-sm text-slate-400">{b.typed.tiles ? 'Build what you hear from the tiles.' : 'Type what you hear.'}</p>
            <div className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm text-slate-500">…</div>
            <p className="text-xs text-emerald-400">Answer: <span className="font-semibold">{b.typed.answer}</span></p>
          </div>
        )}
        {b.questions?.map((q, k) => (
          <div key={k} className="space-y-2">
            <p className="text-base font-semibold text-white">{q.question}</p>
            <div className="space-y-2">
              {q.options.map((o, j) => (
                <div key={j} className={`px-4 py-3 rounded-2xl border text-sm font-semibold ${
                  j === q.correctIndex ? 'border-emerald-600 bg-slate-800 text-slate-100' : 'border-slate-600 bg-slate-800 text-slate-100'
                }`}>
                  {o}{j === q.correctIndex && <span className="ml-2 text-xs font-normal text-emerald-400">✓ right</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
        {b.script?.trim() && (
          <div className="rounded-xl border border-dashed border-slate-700 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-slate-500 mb-1">Script · only you see this</p>
            <p className="whitespace-pre-line text-xs text-slate-400">{b.script}</p>
          </div>
        )}
      </div>
    </div>
  )
}
