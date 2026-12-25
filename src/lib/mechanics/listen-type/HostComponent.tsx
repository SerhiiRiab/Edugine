'use client'

import { Ear, Volume2 } from 'lucide-react'
import { displayAnswer, primaryAnswer } from '@/lib/self-test/grading'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { ListeningSheet } from '@/lib/mechanics/listen-quiz/listening-sheet'

export interface ListenTypeHostItem { id: string; text: string; audio_url?: string; tiles?: boolean }

interface Props {
  participants: QuizHostParticipant[]
  items: ListenTypeHostItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Listen & Type for the host: per student the phrase they are on, what
 *  they typed (green / red) and the correct one. Phrases with no recording
 *  are listed on top for the host to read aloud. */
export function ListenTypeHostPanel(props: Props) {
  const unrecorded = props.items.map((it, n) => ({ it, n })).filter(({ it }) => !isLessonAudioUrl(it.audio_url))
  return (
    <div className="space-y-4">
      {unrecorded.length > 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-sky-800">
            <Ear className="w-4 h-4" />
            {unrecorded.length === props.items.length ? 'No recordings — read each phrase aloud' : `No recording for ${unrecorded.length} — read these aloud`}
          </p>
          <ol className="space-y-1 text-sm text-slate-700">
            {unrecorded.map(({ it, n }) => (
              <li key={it.id}><span className="text-slate-400 mr-1.5">{n + 1}.</span>{primaryAnswer(it.text)}</li>
            ))}
          </ol>
        </div>
      )}
      <ListeningSheet
        note="Students hear each phrase and type it (or build it from tiles)."
        blocks={props.items.map((it, n) => ({ key: it.id, label: `Phrase ${n + 1}${it.tiles ? ' · tiles' : ''}`, audio_url: it.audio_url, answer: displayAnswer(it.text) }))} />
      <QuizIndividualHostPanel
        {...props}
        renderTask={it => (
          <span className="inline-flex items-center gap-2 text-slate-300">
            {isLessonAudioUrl(it.audio_url) ? <Volume2 className="w-4 h-4" /> : <Ear className="w-4 h-4" />}
            {isLessonAudioUrl(it.audio_url) ? 'Listening' : 'You read it aloud'}{it.tiles ? ' · tiles' : ''}
          </span>
        )}
        renderCorrect={it => displayAnswer(it.text)}
        renderAnswer={(_it, answer, correct, dark) => {
          const text = typeof answer.text === 'string' && answer.text.trim() ? answer.text : '—'
          return (
            <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>
              {text}
            </span>
          )
        }}
      />
    </div>
  )
}
