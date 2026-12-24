import { describe, expect, it } from 'vitest'
import { canDisableTeacher, decideAddTeacher, sortTeachers, teacherLetter, teacherMessage, teacherSignInLink } from './teachers-core'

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
