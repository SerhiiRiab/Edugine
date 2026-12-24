import { describe, expect, it } from 'vitest'
import { matchesTutorStatus, readStatusFilter, readStudentStatus, storedStatus, tutorMaySee } from './student-status'

describe('student status (1b)', () => {
  it('NULL and unknown read as not enrolled; not enrolled is stored as NULL', () => {
    expect(readStudentStatus(null)).toBe('not_enrolled')
    expect(readStudentStatus('weird')).toBe('not_enrolled')
    expect(readStudentStatus('paused')).toBe('paused')
    expect(storedStatus('not_enrolled')).toBeNull()
    expect(storedStatus('left')).toBe('left')
  })
  it('tutors never see students who left', () => {
    expect(tutorMaySee('left')).toBe(false)
    expect(tutorMaySee('paused')).toBe(true)
    expect(tutorMaySee('not_enrolled')).toBe(true)
  })
  it('filters: active hides left by default; tutor all / none / id', () => {
    const left = { tutorId: 't1', status: 'left' as const }
    const learning = { tutorId: 't1', status: 'learning' as const }
    const noTutor = { tutorId: null, status: 'learning' as const }
    expect(readStatusFilter(undefined)).toBe('active')
    expect(matchesTutorStatus(left, 'all', 'active')).toBe(false)
    expect(matchesTutorStatus(left, 'all', 'all')).toBe(true)
    expect(matchesTutorStatus(left, 'all', 'left')).toBe(true)
    expect(matchesTutorStatus(learning, 't1', 'learning')).toBe(true)
    expect(matchesTutorStatus(learning, 't2', 'active')).toBe(false)
    expect(matchesTutorStatus(noTutor, 'none', 'active')).toBe(true)
    expect(matchesTutorStatus(learning, 'none', 'active')).toBe(false)
  })
})
