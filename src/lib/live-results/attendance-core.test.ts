import { describe, expect, it } from 'vitest'
import { missedSessions } from './attendance-core'

describe('missedSessions', () => {
  const inv = (s: string) => ({ session_id: s, lesson_id: 'L', host_id: 'T', invited_at: '2026-12-20T09:00:00Z' })
  it('counts a lesson that happened without the student', () => {
    const happened = new Map([['S1', { at: '2026-12-20T10:00:00Z', studentIds: new Set(['B']) }]])
    expect(missedSessions('A', [inv('S1')], happened)).toEqual([{ sessionId: 'S1', lessonId: 'L', hostId: 'T', at: '2026-12-20T10:00:00Z' }])
  })
  it('skips lessons the student was in and lessons that never happened', () => {
    const happened = new Map([['S1', { at: '2026-12-20T10:00:00Z', studentIds: new Set(['A']) }]])
    expect(missedSessions('A', [inv('S1'), inv('S2')], happened)).toEqual([])
  })
})
