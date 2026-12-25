'use client'

import { Ear, Headphones } from 'lucide-react'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { isLessonImageUrl } from '@/lib/lesson-images'

export interface SheetQuestion { question: string; options: string[]; correctIndex: number }
export interface SheetBlock {
  key: string
  label: string
  audio_url?: string
  image_url?: string
  /** What the recording says — the host reads it aloud when there is none. */
  script?: string
  questions?: SheetQuestion[]
  /** Answer when there are no options (Listen & Type, Listen & Match). */
  answer?: string
}

/** The host's copy of the listening task: every recording to play, the
 *  picture, and the questions / options as students get them (right one in
 *  green; students see the options in their own shuffled order). */
export function ListeningSheet({ blocks, note }: { blocks: SheetBlock[]; note?: string }) {
  if (blocks.length === 0) return null
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white">
      <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer select-none text-sm font-semibold text-slate-700">
        <Headphones className="w-4 h-4 text-sky-600" />
        What students see · play the recordings
        <span className="text-xs font-normal text-slate-400">({blocks.length})</span>
        <span className="ml-auto text-xs font-normal text-slate-400 group-open:hidden">Show</span>
        <span className="ml-auto text-xs font-normal text-slate-400 hidden group-open:inline">Hide</span>
      </summary>
      <div className="border-t border-slate-100 px-4 py-3 space-y-4">
        {note && <p className="text-xs text-slate-500">{note}</p>}
        {blocks.map(b => (
          <div key={b.key} className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{b.label}</p>
            <div className="flex flex-wrap items-start gap-3">
              {isLessonImageUrl(b.image_url) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.image_url} alt="" className="w-32 h-24 object-cover rounded-lg border border-slate-200" />
              )}
              <div className="flex-1 min-w-[14rem] space-y-2">
                {isLessonAudioUrl(b.audio_url)
                  ? <audio controls preload="none" src={b.audio_url} className="h-9 w-full max-w-md" />
                  : <p className="flex items-center gap-1.5 text-xs font-semibold text-sky-700"><Ear className="w-3.5 h-3.5" /> No recording — you read it aloud</p>}
                {b.script?.trim() && (
                  <p className="whitespace-pre-line text-xs text-slate-500 border-l-2 border-slate-200 pl-2">{b.script}</p>
                )}
                {b.answer && <p className="text-sm">→ <span className="font-semibold text-emerald-700">{b.answer}</span></p>}
              </div>
            </div>
            {b.questions?.map((q, n) => (
              <div key={n} className="rounded-xl bg-slate-50 px-3 py-2 space-y-1.5">
                <p className="text-sm font-medium text-slate-800">{q.question}</p>
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((o, k) => (
                    <span key={k} className={`px-2.5 py-1 rounded-lg border text-sm ${
                      k === q.correctIndex ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold' : 'border-slate-200 bg-white text-slate-600'
                    }`}>{o}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </details>
  )
}
