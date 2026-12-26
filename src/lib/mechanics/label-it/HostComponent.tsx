'use client'

import { displayAnswer } from '@/lib/self-test/grading'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { labelItPictures, pointOf } from './core'
import { LabelPicture } from './picture'

export interface LabelItHostItem {
  id: string; text: string; x: number; y: number
  new_picture?: boolean; image_url?: string; type?: boolean; extras?: string[]
}

interface Props {
  participants: QuizHostParticipant[]
  items: LabelItHostItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Label It for the host: the picture(s) with the answers on top, then
 *  per student the point they are on, their word (green / red) and the key. */
export function LabelItHostPanel(props: Props) {
  const { items } = props
  const pictures = labelItPictures(items)
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {pictures.map(pic => (
          <div key={pic.start} className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-500">
              {pictures.length > 1 ? `Picture ${pictures.indexOf(pic) + 1} · ` : ''}{pic.type ? 'Students type the words' : 'Students pick the words from the bank'}
            </p>
            <LabelPicture dark={false} imageUrl={pic.image_url} points={pic.items} labels={pic.items.map(i => displayAnswer(i.text))} />
          </div>
        ))}
      </div>
      <QuizIndividualHostPanel
        {...props}
        renderTask={it => {
          const at = pointOf(items, items.indexOf(it))
          return <p className="text-base font-semibold text-white text-left">Number {at?.number ?? '?'}</p>
        }}
        renderCorrect={it => displayAnswer(it.text)}
        renderAnswer={(_it, answer, correct, dark) => {
          const text = typeof answer.text === 'string' && answer.text.trim() ? answer.text : '—'
          return (
            <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>{text}</span>
          )
        }}
      />
    </div>
  )
}
