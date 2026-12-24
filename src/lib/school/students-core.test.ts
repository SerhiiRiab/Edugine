import { describe, expect, it } from 'vitest'
import { buildStudentRows, filterStudents } from './students-core'

const input = () => ({
  profiles: [
    { id: 'a', full_name: 'Anna', email: 'anna@x.ua', created_at: '2026-12-01T10:00:00Z' },
    { id: 'b', full_name: 'Bohdan', email: 'b@x.ua', created_at: '2026-12-02T10:00:00Z' },
    { id: 'c', full_name: null, email: 'c@x.ua', created_at: '2026-12-03T10:00:00Z' },
  ],
  states: [
    { student_id: 'a', cluster_code: 'G1', state: 'knows', provisional: false, updated_at: '2026-12-05T10:00:00Z' },
    { student_id: 'a', cluster_code: 'G2', state: 'border', provisional: true, updated_at: '2026-12-05T10:00:00Z' },
    { student_id: 'a', cluster_code: 'F1', state: 'fog', provisional: false, updated_at: '2026-12-04T10:00:00Z' },
  ],
  sessions: [
    { student_id: 'a', status: 'finished', finished_at: '2026-12-05T09:59:00Z', created_at: '2026-12-05T09:30:00Z' },
    { student_id: 'b', status: 'active', finished_at: null, created_at: '2026-12-02T11:00:00Z' },
  ],
  trials: [
    { student_id: 'a', status: 'cancelled', tutor_id: null, created_at: '2026-12-05T11:00:00Z' },
    { student_id: 'a', status: 'scheduled', tutor_id: 't1', created_at: '2026-12-06T11:00:00Z' },
  ],
  staffNames: new Map([['t1', 'Olena']]),
})

describe('school student list', () => {
  it('students the school added: who, invitation, sign-in (132)', () => {
    const base = input()
    base.profiles.push({ id: 'd', full_name: 'Dana', email: 'd@x.ua', created_at: '2026-12-07T10:00:00Z', added_by: 'c1', added_at: '2026-12-07T10:00:00Z', invite_sent_at: '2026-12-07T10:00:05Z' } as never)
    const rows = buildStudentRows({ ...base, staffNames: new Map([['t1', 'Olena'], ['c1', 'Coordinator Ira']]), lastSignIn: new Map([['d', null]]) })
    expect(rows.find(r => r.id === 'd')!.school).toEqual({
      addedBy: 'Coordinator Ira', addedAt: '2026-12-07T10:00:00Z', inviteSentAt: '2026-12-07T10:00:05Z', lastSignInAt: null,
    })
    expect(rows.find(r => r.id === 'a')!.school).toBeNull()
  })

  it('main tutor wins over the trial tutor; status from the profile (133)', () => {
    const base = input()
    base.profiles[0] = { ...base.profiles[0], tutor_id: 'c1', student_status: 'paused' } as never
    const rows = buildStudentRows({ ...base, staffNames: new Map([['t1', 'Olena'], ['c1', 'Iryna']]) })
    const a = rows.find(r => r.id === 'a')!
    expect([a.tutor, a.tutorId, a.tutorFromTrial, a.status]).toEqual(['Iryna', 'c1', false, 'paused'])
    const b = rows.find(r => r.id === 'b')!
    expect([b.tutor, b.tutorFromTrial, b.status]).toEqual([null, false, 'not_enrolled'])
  })

  it('summarises map, test and latest trial request', () => {
    const rows = buildStudentRows(input())
    const a = rows.find(r => r.id === 'a')!
    expect(a.counts).toEqual({ knows: 1, passive: 0, border: 1, fog: 1, fading: 0 })
    expect(a.provisional).toBe(1)
    expect(a.test).toBe('finished')
    expect(a.testFinishedAt).toBe('2026-12-05T09:59:00Z')
    expect(a.trialStatus).toBe('scheduled')
    expect(a.tutor).toBe('Olena')
    const b = rows.find(r => r.id === 'b')!
    expect(b.counts).toBeNull()
    expect(b.test).toBe('in_progress')
    expect(rows.find(r => r.id === 'c')!.test).toBe('none')
  })

  it('sorts by last activity, newest first', () => {
    expect(buildStudentRows(input()).map(r => r.id)).toEqual(['a', 'c', 'b'])
  })

  it('filters by name or email and by having a map', () => {
    const rows = buildStudentRows(input())
    expect(filterStudents(rows, 'ANN', false).map(r => r.id)).toEqual(['a'])
    expect(filterStudents(rows, 'c@x', false).map(r => r.id)).toEqual(['c'])
    expect(filterStudents(rows, '', true).map(r => r.id)).toEqual(['a'])
  })
})
