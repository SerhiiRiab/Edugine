'use client'

import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { shuffled } from '@/lib/mechanics/individual-quiz'
import { rightReply, type CompleteChatLiveItem } from './PlayerComponent'
import { ChatView } from './chat-view'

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
      renderTask={(it, { participantId }) => {
        // The options in the student's own order (same seed as their screen).
        const order = it.options ? shuffled(it.options.map((_, i) => i), `${participantId}:${it.id}`) : []
        return (
          <div className="space-y-2 text-left">
            <ChatView chat={it.chat} compact />
            {it.options
              ? (
                <div className="space-y-1">
                  {order.map(i => (
                    <p key={i} className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-slate-200">{it.options![i]}</p>
                  ))}
                </div>
              )
              : <p className="text-slate-400 italic text-center">Writes the reply</p>}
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
