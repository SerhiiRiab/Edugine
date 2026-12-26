import { describe, expect, it } from 'vitest'
import { parseChat, parseCompleteChatLine, validateCompleteChatItem, writesReply } from './core'
import { toSelfTestActivity } from '@/lib/self-test/safe-items'
import { gradeItemAnswer } from '@/lib/self-test/grading'

describe('complete_chat', () => {
  it('parses the chat; You / Me are the student', () => {
    expect(parseChat('Alex: Hi! / You: Hey / Alex: Free tonight?')).toEqual([
      { name: 'Alex', text: 'Hi!' }, { name: 'You', text: 'Hey', me: true }, { name: 'Alex', text: 'Free tonight?' },
    ])
    expect(parseChat('no speaker here')).toBeNull()
  })

  it('parses a pick line and a write line', () => {
    expect(parseCompleteChatLine('Sam: Cinema tonight? | No thanks | *Sounds great! | I am cinema')).toMatchObject({
      options: ['No thanks', 'Sounds great!', 'I am cinema'], correctIndex: 1,
    })
    expect(parseCompleteChatLine("Sam: Thanks for your help! | write: You're welcome!/No problem!")).toMatchObject({
      answer: "You're welcome!/No problem!",
    })
    expect(parseCompleteChatLine('Sam: Hi | a | b')).toBeNull() // nothing marked
    expect(parseCompleteChatLine('Sam: Hi')).toBeNull()
  })

  it('validates: options or an answer, not both', () => {
    const chat = [{ name: 'Sam', text: 'Hi' }]
    expect(validateCompleteChatItem({ chat, answer: 'Hello' })).toBe(true)
    expect(validateCompleteChatItem({ chat, options: ['a', 'b'], correctIndex: 1 })).toBe(true)
    expect(validateCompleteChatItem({ chat, options: ['a', 'b'], correctIndex: 1, answer: 'a' })).toBe(false)
    expect(validateCompleteChatItem({ chat: [], answer: 'Hello' })).toBe(false)
    expect(writesReply({ answer: 'x' })).toBe(true)
  })

  it('never sends the right reply to tests, grades on the server', () => {
    const act = toSelfTestActivity('complete_chat', [
      { id: 'a', data: { chat: [{ name: 'Sam', text: 'Cinema?' }], options: ['No', 'Sounds great!'], correctIndex: 1 } },
      { id: 'b', data: { chat: [{ name: 'Sam', text: 'Thanks!' }], answer: "You're welcome!" } },
    ] as never, () => 'x')
    if (act.kind !== 'items') throw new Error('items expected')
    expect(JSON.stringify(act)).not.toContain('welcome')
    expect(JSON.stringify(act)).not.toContain('correctIndex')
    expect(act.items[0].choices?.map(c => c.text).sort()).toEqual(['No', 'Sounds great!'])
    expect(act.items[1].choices).toBeUndefined()
    expect(gradeItemAnswer({ mechanic: 'complete_chat', choice: 1 }, { options: ['No', 'Sounds great!'], correctIndex: 1 })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'complete_chat', choice: 0 }, { options: ['No', 'Sounds great!'], correctIndex: 1 })).toBe(false)
    expect(gradeItemAnswer({ mechanic: 'complete_chat', choice: null, text: 'you are welcome' }, { answer: "You're welcome!" })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'complete_chat', choice: null, text: '' }, { answer: "You're welcome!" })).toBe(null)
  })
})
