'use client'

import { Ear } from 'lucide-react'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { HostAudio } from '@/lib/mechanics/listen-type/HostComponent'
import { isLessonImageUrl } from '@/lib/lesson-images'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import type { SheetBlock } from './listening-sheet'
import { matchPool } from '@/lib/mechanics/listen-match/core'

export interface ListenQuizHostItem { id: string; question: string; options: string[]; correctIndex: number; audio_url?: string; script?: string; image_url?: string }

interface Props {
  /** Listen & Match: each student gets only some of the words (matchPool). */
  match?: boolean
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
      <QuizIndividualHostPanel
        {...props}
        renderTask={(it, { index, participantId }) => {
          // The task as on the student's phone: recording, picture, question, options.
          const offered = props.match
            ? matchPool(props.items.length, index, `${participantId}:${index}`)
            : it.options.map((_, k) => k)
          return (
            <div className="space-y-2 text-left">
              {isLessonImageUrl(it.image_url) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image_url} alt="" className="w-full max-h-28 object-cover rounded-lg" />
              )}
              <HostAudio url={it.audio_url} />
              <p className="text-sm font-semibold text-white">{props.match ? `${it.question}: which one is it?` : it.question || 'What did you hear?'}</p>
              <div className="flex flex-wrap gap-1.5">
                {offered.map(k => (
                  <span key={k} className={`px-2 py-1 rounded-lg border text-xs ${k === it.correctIndex ? 'border-emerald-500 text-emerald-200' : 'border-slate-600 text-slate-200'}`}>
                    {it.options[k]}
                  </span>
                ))}
              </div>
            </div>
          )
        }}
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

/** The host's Student view: Listening Quiz one block per clip (its questions under
 *  it), Listen & Choose one per phrase, Listen & Match one per recording. */
export function sheetBlocks(kind: 'listen_quiz' | 'listen_choose' | 'listen_match', items: ListenQuizHostItem[]): SheetBlock[] {
  if (kind === 'listen_match') {
    // The options of recording n as a student gets them (matchPool), in editor order.
    return items.map((it, n) => {
      const pool = matchPool(items.length, n, `preview:${n}`)
      return {
        key: it.id, label: `Recording ${n + 1}`, audio_url: it.audio_url, script: it.script,
        questions: [{ question: 'Which one is it?', options: pool.map(i => it.options[i]), correctIndex: pool.indexOf(n) }],
      }
    })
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
