'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Send, X } from 'lucide-react'
import { displayAnswer, isListenTypeCorrect } from '@/lib/self-test/grading'
import { QuizHeader, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'
import { ChatView } from './chat-view'
import type { ChatMessage } from './types'

export interface CompleteChatLiveItem {
  id: string
  chat: ChatMessage[]
  options?: string[]
  correctIndex?: number
  answer?: string
}

/** The right reply as text. */
export const rightReply = (it: CompleteChatLiveItem): string =>
  it.options ? it.options[it.correctIndex ?? 0] ?? '' : displayAnswer(it.answer ?? '')

/** Live Complete the Chat: the chat → pick the next reply (or write it). */
export function CompleteChatPlayerPanel(props: IndividualQuizPanelProps<CompleteChatLiveItem>) {
  const { items } = props
  const quiz = useIndividualQuiz(props)
  const item = items[quiz.currentIndex]
  const [picked, setPicked] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  useEffect(() => { setPicked(null); setTyped('') }, [quiz.currentIndex])

  const order = useMemo(
    () => (item?.options ? shuffled(item.options.map((_, i) => i), `${props.participantId}:${item.id}`) : []),
    [item, props.participantId],
  )
  const checked = quiz.lastResult !== null
  const write = !item?.options

  function choose(i: number) {
    if (!item || checked) return
    setPicked(i)
    quiz.answer(i === item.correctIndex, { choice: i, text: item.options?.[i] ?? '' })
  }
  function send() {
    if (!item || checked || !typed.trim()) return
    quiz.answer(isListenTypeCorrect(typed, item.answer ?? ''), { text: typed })
  }

  const replyText = write ? (checked ? typed : '') : picked !== null ? item?.options?.[picked] ?? '' : ''

  return (
    <div className="flex-1 flex flex-col">
      <QuizHeader {...props} score={quiz.score} currentIndex={quiz.currentIndex} total={items.length} />
      <div className="flex-1 flex flex-col px-4 py-4 gap-4 overflow-y-auto">
        {item && (
          <>
            <p className="text-sm text-slate-400">{write ? 'Write the next reply.' : 'Pick the best next reply.'}</p>
            <ChatView chat={item.chat} reply={{ text: replyText, correct: checked ? quiz.lastResult : null }} />

            {write ? (
              <div className="flex gap-2">
                <input
                  value={typed}
                  onChange={e => setTyped(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); send() } }}
                  disabled={checked}
                  maxLength={300}
                  autoComplete="off" autoCorrect="off" autoCapitalize="sentences" spellCheck={false}
                  placeholder="Type your reply…"
                  aria-label="Your reply"
                  className="flex-1 rounded-full border border-slate-700 bg-slate-800 px-4 py-3 text-base text-white focus:outline-none focus:border-violet-500"
                />
                <button type="button" onClick={send} disabled={checked || !typed.trim()} aria-label="Send"
                  className="w-12 h-12 shrink-0 rounded-full bg-violet-600 hover:bg-violet-500 disabled:opacity-40 flex items-center justify-center text-white">
                  <Send className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="grid gap-2">
                {order.map(i => (
                  <button key={i} type="button" disabled={checked} onClick={() => choose(i)}
                    className={`text-left rounded-2xl border-2 px-4 py-3 text-base transition-colors ${
                      checked && i === item.correctIndex ? 'border-emerald-500 bg-emerald-900/30 text-white'
                      : checked && i === picked ? 'border-red-500 bg-red-900/30 text-white'
                      : 'border-slate-700 bg-slate-800 hover:border-violet-500 text-slate-100'
                    }`}>
                    {item.options?.[i]}
                  </button>
                ))}
              </div>
            )}

            {checked && (
              <div className="flex items-start gap-2 text-sm">
                {quiz.lastResult
                  ? <><Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span className="text-emerald-300">Good reply!</span></>
                  : <><X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /><span className="text-red-300">Better: <span className="font-semibold">{rightReply(item)}</span></span></>}
              </div>
            )}
          </>
        )}
        <Stats correct={quiz.correctCount} score={quiz.score} left={Math.max(0, items.length - quiz.currentIndex - (checked ? 1 : 0))} />
      </div>
    </div>
  )
}
