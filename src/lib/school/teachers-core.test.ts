import { describe, expect, it } from 'vitest'
import { canDisableTeacher, decideAddTeacher, sortTeachers, teacherLetter, teacherMessage, teacherSignInLink, toReview, weeklyLoad } from './teachers-core'

describe('Teachers page (1c)', () => {
  it('decides what Add teacher does with an email', () => {
    expect(decideAddTeacher([])).toEqual({ kind: 'new' })
    expect(decideAddTeacher([{ id: 't', role: 'tutor', school_tutor: false }])).toEqual({ kind: 'mark', id: 't' })
    expect(decideAddTeacher([{ id: 't', role: 'tutor', school_tutor: true }])).toEqual({ kind: 'already', id: 't' })
    expect(decideAddTeacher([{ id: 'c', role: 'coordinator', school_tutor: null }])).toEqual({ kind: 'already', id: 'c' })
    expect(decideAddTeacher([{ id: 's', role: 'student', school_tutor: null }])).toEqual({ kind: 'student', id: 's' })
  })
  it('the letter: one-click button with the token, the messenger text without it', () => {
    const link = teacherSignInLink('a@b.co', 'tok+1')
    expect(link).toBe('https://www.edugine.app/invite?token_hash=tok%2B1&email=a%40b.co')
    const l = teacherLetter('Iryna Petrenko', 'a@b.co', undefined, link)
    expect(l.text).toContain('Hello Iryna,')
    expect(l.html).toContain('token_hash=tok%2B1')
    expect(teacherLetter('Iryna', 'a@b.co').text).toContain('https://www.edugine.app/login')
    expect(teacherMessage('Iryna', 'a@b.co')).not.toContain('token')
  })
  it('only tutors can be switched off, never yourself', () => {
    expect(canDisableTeacher({ id: 'x', role: 'tutor' }, 'me')).toBe(true)
    expect(canDisableTeacher({ id: 'me', role: 'tutor' }, 'me')).toBe(false)
    expect(canDisableTeacher({ id: 'x', role: 'coordinator' }, 'me')).toBe(false)
  })
  it('sorts school staff first, then by role and name', () => {
    const rows = sortTeachers([
      { name: 'Zed', role: 'tutor' as const, school: true },
      { name: 'Old', role: 'tutor' as const, school: false },
      { name: 'Ann', role: 'coordinator' as const, school: true },
      { name: 'Bob', role: 'tutor' as const, school: true },
    ])
    expect(rows.map(r => r.name)).toEqual(['Ann', 'Bob', 'Zed', 'Old'])
  })
})

describe('weeklyLoad (15д)', () => {
  const s = (o: Partial<{ weekday: number; startTime: string; endTime: string; startsOn: string | null; endsOn: string | null; pause: { from: string; until: string | null } | null }>) =>
    ({ weekday: 1, startTime: '10:00', endTime: '11:00', startsOn: null, endsOn: null, pause: null, ...o })
  it('counts running weekly slots only', () => {
    const r = weeklyLoad([
      s({}),
      s({ startTime: '18:00', endTime: '19:30' }),
      s({ startsOn: '2027-01-05', endsOn: '2027-01-05' }), // one-off
      s({ endsOn: '2026-12-01' }), // ended
      s({ startsOn: '2027-03-01' }), // not yet
      s({ pause: { from: '2026-12-20', until: null } }), // paused
      s({ pause: { from: '2026-12-01', until: '2026-12-10' } }), // pause over
    ], '2027-01-02')
    expect(r).toEqual({ lessons: 3, minutes: 60 + 90 + 60 })
  })
})

describe('toReview (15д)', () => {
  it('keeps tutors who are not ours and not blocked', () => {
    const rows = [
      { id: 'a', role: 'tutor' as const, school: false, blocked: false },
      { id: 'b', role: 'tutor' as const, school: true, blocked: false },
      { id: 'c', role: 'tutor' as const, school: false, blocked: true },
      { id: 'd', role: 'coordinator' as const, school: true, blocked: false },
    ]
    expect(toReview(rows).map(r => r.id)).toEqual(['a'])
  })
})
