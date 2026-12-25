'use client'

import { Ear, Volume2 } from 'lucide-react'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { ListeningSheet, type SheetBlock } from './listening-sheet'

export interface ListenQuizHostItem { id: string; question: string; options: string[]; correctIndex: number; audio_url?: string; script?: string; image_url?: string }

interface Props {
  /** Shapes the host's «What students see» sheet; the live view is the same. */
  kind: 'listen_quiz' | 'listen_choose' | 'listen_match'
  participants: QuizHostParticipant[]
  items: ListenQuizHostItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Listening Quiz for the host: per student the question they are on,
 *  the option they picked (green / red) and the right one. Clips with no
 *  recording are shown on top as a script to read aloud. */
export function ListenQuizHostPanel(props: Props) {
  const unrecorded = props.items.filter(it => it.script?.trim() && !isLessonAudioUrl(it.audio_url))
  const { kind, ...panel } = props
  return (
    <div className="space-y-4">
      {unrecorded.length > 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 space-y-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-sky-800">
            <Ear className="w-4 h-4" /> No recording — read this aloud, then students answer
          </p>
          {unrecorded.map(it => (
            <p key={it.id} className="whitespace-pre-line text-sm text-slate-700 border-l-2 border-sky-300 pl-3">{it.script}</p>
          ))}
        </div>
      )}
      <ListeningSheet blocks={sheetBlocks(kind, props.items)}
        note={kind === 'listen_match'
          ? `Students hear the recordings one by one and pick from the words still left (always at least 3): ${props.items[0]?.options.join(' · ') ?? ''}`
          : 'Options are shuffled for each student.'} />
      <QuizIndividualHostPanel
        {...panel}
        renderTask={it => (
          <span className="inline-flex items-center gap-2 text-slate-200">
            {isLessonAudioUrl(it.audio_url) ? <Volume2 className="w-4 h-4 shrink-0" /> : <Ear className="w-4 h-4 shrink-0" />}
            {it.question || 'What did you hear?'}
          </span>
        )}
        renderCorrect={it => it.options[it.correctIndex] ?? ''}
        renderAnswer={(it, answer, correct, dark) => {
          const c = typeof answer.choice === 'number' ? it.options[answer.choice] : undefined
          return (
            <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>
              {c ?? '—'}
            </span>
          )
        }}
      />
    </div>
  )
}

/** The host's sheet: Listening Quiz one block per clip (its questions under
 *  it), Listen & Choose one per phrase, Listen & Match one per recording. */
export function sheetBlocks(kind: Props['kind'], items: ListenQuizHostItem[]): SheetBlock[] {
  if (kind === 'listen_match') {
    return items.map((it, n) => ({ key: it.id, label: `Recording ${n + 1}`, audio_url: it.audio_url, script: it.script, answer: it.options[it.correctIndex] }))
  }
  const q = (it: ListenQuizHostItem) => ({ question: it.question || 'What did you hear?', options: it.options, correctIndex: it.correctIndex })
  if (kind === 'listen_choose') {
    return items.map((it, n) => ({ key: it.id, label: `Phrase ${n + 1}`, audio_url: it.audio_url, image_url: it.image_url, script: it.script, questions: [q(it)] }))
  }
  const blocks: SheetBlock[] = []
  items.forEach((it, n) => {
    const last = blocks[blocks.length - 1]
    if (!last || it.script?.trim() || (n > 0 && it.audio_url !== items[n - 1].audio_url)) {
      blocks.push({ key: it.id, label: `Recording ${blocks.length + 1}`, audio_url: it.audio_url, image_url: it.image_url, script: it.script, questions: [q(it)] })
    } else {
      last.questions!.push(q(it))
    }
  })
  return blocks
}
