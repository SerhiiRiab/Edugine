import { describe, expect, it } from 'vitest'
import { decideHrInvite, hrLetter, hrMessage } from './invite-core'

describe('HR invitation (16)', () => {
  it('decides by the existing accounts', () => {
    expect(decideHrInvite([])).toEqual({ kind: 'new' })
    expect(decideHrInvite([{ id: 'a', role: 'hr' }])).toEqual({ kind: 'hr', id: 'a' })
    expect(decideHrInvite([{ id: 'b', role: 'student' }])).toEqual({ kind: 'taken', role: 'student' })
  })
  it('writes the letter with the one-click link, escaped', () => {
    const l = hrLetter('Olena Shevchenko', 'A<B>', 'hr@a.com', 'https://x/invite?token_hash=t')
    expect(l.text).toContain('Вітаємо, Olena!')
    expect(l.text).toContain('https://x/invite?token_hash=t')
    expect(l.html).toContain('A&lt;B&gt;')
    expect(hrMessage('Olena', 'Acme', 'hr@a.com')).not.toContain('token')
  })
})
