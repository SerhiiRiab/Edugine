import type { ChatMessage, CompleteChatItem } from './types'

const str = (v: unknown, max: number) => typeof v === 'string' && v.trim() !== '' && v.length <= max

/** Validate an item (registry + import): a chat and either options or an answer. */
export function validateCompleteChatItem(data: unknown): data is CompleteChatItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  const chat = d.chat
  if (!Array.isArray(chat) || chat.length < 1 || chat.length > 12) return false
  if (!chat.every(m => typeof m === 'object' && m !== null
    && str((m as ChatMessage).name, 40) && str((m as ChatMessage).text, 300)
    && ((m as ChatMessage).me === undefined || typeof (m as ChatMessage).me === 'boolean'))) return false
  const hasOptions = d.options !== undefined
  const hasAnswer = d.answer !== undefined
  if (hasOptions === hasAnswer) return false
  if (hasOptions) {
    const o = d.options
    return Array.isArray(o) && o.length >= 2 && o.length <= 6 && o.every(x => str(x, 300))
      && Number.isInteger(d.correctIndex) && (d.correctIndex as number) >= 0 && (d.correctIndex as number) < o.length
  }
  return str(d.answer, 300) && d.correctIndex === undefined
}

/** The student writes the reply (no options). */
export const writesReply = (item: { options?: unknown; answer?: unknown }): boolean => !Array.isArray(item.options)

/** "Alex: Hi! / You: Hey / Alex: Free tonight?" → messages; "You:" / "Me:" = the student. */
export function parseChat(text: string): ChatMessage[] | null {
  const lines = text.split(/\s+\/\s+|\n/).map(l => l.trim()).filter(Boolean)
  const out: ChatMessage[] = []
  for (const line of lines) {
    const m = line.match(/^([^:]{1,40}):\s*(.+)$/)
    if (!m) return null
    const name = m[1].trim()
    const me = /^(you|me|я|ви)$/i.test(name)
    out.push(me ? { name: 'You', text: m[2].trim(), me: true } : { name, text: m[2].trim() })
  }
  return out.length ? out : null
}

/**
 * "Alex: Free tonight? / You: Yes! / Alex: Cinema? | *Sounds great! | I am cinema. | No, thanks you."
 * (the right reply marked with *), or "… | write: Sounds great!/Great idea!" — the
 * student writes the reply. In the chat " / " starts a new message.
 */
export function parseCompleteChatLine(line: string, sep = '|'): CompleteChatItem | null {
  const [chatText, ...rest] = line.split(sep).map(p => p.trim())
  const chat = chatText ? parseChat(chatText) : null
  if (!chat) return null
  const parts = rest.filter(Boolean)
  const write = parts.length === 1 ? parts[0].match(/^write\s*:\s*(.+)$/i) : null
  const item: CompleteChatItem = write
    ? { chat, answer: write[1].trim() }
    : (() => {
        const marked = parts.map((o, i) => (o.startsWith('*') ? i : -1)).filter(i => i >= 0)
        return marked.length === 1
          ? { chat, options: parts.map(o => o.replace(/^\*\s*/, '')), correctIndex: marked[0] }
          : { chat }
      })()
  return validateCompleteChatItem(item) ? item : null
}

/** Read the chat of a stored item (anything malformed is dropped). */
export function readChat(v: unknown): ChatMessage[] {
  if (!Array.isArray(v)) return []
  return v.filter((m): m is ChatMessage => typeof m === 'object' && m !== null
    && typeof (m as ChatMessage).name === 'string' && typeof (m as ChatMessage).text === 'string')
    .map(m => (m.me ? { name: m.name, text: m.text, me: true } : { name: m.name, text: m.text }))
}
