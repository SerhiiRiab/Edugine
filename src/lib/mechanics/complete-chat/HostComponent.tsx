'use client'

import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { rightReply, type CompleteChatLiveItem } from './PlayerComponent'

interface Props {
  participants: QuizHostParticipant[]
  items: CompleteChatLiveItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Complete the Chat for the host: per student the last message they
 *  answer, their reply (green / red) and the right one. */
export function CompleteChatHostPanel(props: Props) {
  return (
    <QuizIndividualHostPanel
      {...props}
      renderTask={it => {
        const last = it.chat[it.chat.length - 1]
        return (
          <div className="space-y-1 text-left">
            {last && <p className="text-base text-white"><span className="font-semibold text-slate-300">{last.name}:</span> {last.text}</p>}
            <p className="text-xs text-slate-400">{it.options ? 'Picks the reply' : 'Writes the reply'}</p>
          </div>
        )
      }}
      renderCorrect={it => rightReply(it)}
      renderAnswer={(_it, answer, correct, dark) => {
        const text = typeof answer.text === 'string' && answer.text.trim() ? answer.text : '—'
        return <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>{text}</span>
      }}
    />
  )
}
