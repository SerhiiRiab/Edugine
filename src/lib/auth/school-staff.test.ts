import { describe, expect, it } from 'vitest'
import { canManageSchoolTutors, isSchoolStaff } from './roles'

describe('isSchoolStaff (113)', () => {
  it('coordinators and admins count by role', () => {
    expect(isSchoolStaff('coordinator', false)).toBe(true)
    expect(isSchoolStaff('admin', null)).toBe(true)
  })
  it('a tutor counts only when marked', () => {
    expect(isSchoolStaff('tutor', true)).toBe(true)
    expect(isSchoolStaff('tutor', false)).toBe(false)
    expect(isSchoolStaff('tutor', undefined)).toBe(false)
  })
  it('a student never does', () => {
    expect(isSchoolStaff('student', true)).toBe(false)
  })
  it('only an admin marks tutors', () => {
    expect(canManageSchoolTutors('admin')).toBe(true)
    expect(canManageSchoolTutors('coordinator')).toBe(false)
    expect(canManageSchoolTutors('tutor')).toBe(false)
  })
})
