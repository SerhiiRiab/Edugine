import { describe, expect, it } from 'vitest'
import { cleanResultInput, resultStage, sortResults, suggestLevel } from './result-core'

const n = (level: string, state: string) => ({ level, state })

describe('trial result (4)', () => {
  it('suggests the highest closed level', () => {
    const a2 = [n('A2', 'knows'), n('A2', 'knows'), n('A2', 'knows'), n('A2', 'knows'), n('A2', 'border')]
    const b1 = [n('B1', 'knows'), n('B1', 'border'), n('B1+', 'fog')]
    expect(suggestLevel([...a2, ...b1])).toBe('A2')
    expect(suggestLevel([n('A2', 'border'), n('B1', 'fog')])).toBe('A2')
    expect(suggestLevel([n('A2', 'knows'), n('B1', 'knows'), n('B1+', 'knows'), n('B2', 'fog')])).toBe('B1')
    expect(suggestLevel([n('A2', 'fog')])).toBeNull()
  })
  it('validates staff input', () => {
    const known = new Set(['G3', 'L2'])
    expect(cleanResultInput({ level: 'B1', gaps: ['G3', 'G3', 'L2'] }, known)).toEqual({ ok: true, level: 'B1', gaps: ['G3', 'L2'], programId: null, packageId: null })
    expect(cleanResultInput({ level: 'X9' }, known).ok).toBe(false)
    expect(cleanResultInput({ gaps: ['ZZ'] }, known).ok).toBe(false)
    expect(cleanResultInput({ gaps: ['G3', 'L2', 'G4', 'G5'] }, new Set(['G3', 'L2', 'G4', 'G5'])).ok).toBe(false)
    expect(cleanResultInput({}, known).ok).toBe(false)
  })
  it('stage and order for the school', () => {
    expect(resultStage({ first_viewed_at: null, response: null, handled_at: null })).toBe('sent')
    expect(resultStage({ first_viewed_at: 'x', response: null, handled_at: null })).toBe('opened')
    expect(resultStage({ first_viewed_at: 'x', response: 'call', handled_at: null })).toBe('call')
    expect(resultStage({ first_viewed_at: 'x', response: 'call', handled_at: 'y' })).toBe('handled')
    const rows = sortResults([
      { stage: 'sent' as const, sentAt: '2026-12-02' },
      { stage: 'enroll' as const, sentAt: '2026-12-01' },
      { stage: 'call' as const, sentAt: '2026-12-01' },
    ])
    expect(rows.map(r => r.stage)).toEqual(['call', 'enroll', 'sent'])
  })
})
