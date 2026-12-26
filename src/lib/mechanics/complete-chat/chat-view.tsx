'use client'

import type { ChatMessage } from './types'

/** The chat as messenger bubbles: others on the left (name above), the
 *  student's own on the right. `reply` = the student's answer, shown last
 *  (green / red once checked). */
export function ChatView({ chat, reply, dark = true, compact = false }: {
  chat: ChatMessage[]
  reply?: { text: string; correct?: boolean | null }
  dark?: boolean
  /** Smaller (the host's per-student card). */
  compact?: boolean
}) {
  const size = compact ? 'text-xs px-2.5 py-1.5' : 'text-[15px] px-3 py-2'
  const other = dark ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-800'
  const mine = dark ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-900'
  return (
    <div className={`rounded-2xl p-3 space-y-2 ${dark ? 'bg-slate-800/60 border border-slate-700' : 'bg-white border border-slate-200'}`}>
      {chat.map((m, i) => {
        const showName = !m.me && (i === 0 || chat[i - 1].name !== m.name || chat[i - 1].me)
        return (
          <div key={i} className={`flex flex-col ${m.me ? 'items-end' : 'items-start'}`}>
            {showName && <span className={`text-[11px] font-semibold mb-0.5 ml-2 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{m.name}</span>}
            <p className={`max-w-[85%] ${size} leading-snug ${m.me ? `${mine} rounded-2xl rounded-br-md` : `${other} rounded-2xl rounded-bl-md`}`}>{m.text}</p>
          </div>
        )
      })}
      <div className="flex flex-col items-end">
        {reply?.text ? (
          <p className={`max-w-[85%] ${size} leading-snug rounded-2xl rounded-br-md ${
            reply.correct === true ? 'bg-emerald-600 text-white' : reply.correct === false ? 'bg-red-600 text-white' : mine
          }`}>{reply.text}</p>
        ) : (
          <p className={`px-4 py-2 rounded-2xl rounded-br-md border-2 border-dashed text-sm ${dark ? 'border-slate-600 text-slate-500' : 'border-slate-300 text-slate-400'}`}>Your reply…</p>
        )}
      </div>
    </div>
  )
}
