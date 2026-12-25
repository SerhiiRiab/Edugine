import { describe, expect, it } from 'vitest'
import { correctLabel, groupSessions, onePerLesson, sessionDetail, sessionSummary, studentLessons, type ResultRow } from './history-core'

const row = (p: Partial<ResultRow>): ResultRow => ({
  session_id: 's1', lesson_id: 'l1', activity_index: 0, activity_title: 'A', mechanic_id: 'true_false',
  participant_id: 'p1', participant_name: 'Olia', student_id: null, score: 0, correct: null, incorrect: null,
  total: null, session_started_at: '2026-12-18T10:00:00Z', recorded_at: '2026-12-18T10:05:00Z', ...p,
})

describe('groupSessions', () => {
  it('groups by session, sums per participant, newest first', () => {
    const out = groupSessions([
      row({ participant_id: 'p1', score: 300, correct: 3, total: 4 }),
      row({ participant_id: 'p1', activity_index: 1, score: 200, correct: 5, total: 6, student_id: 'st1' }),
      row({ participant_id: 'p2', participant_name: 'Guest', score: 100, correct: 1, total: 4 }),
      row({ session_id: 's2', session_started_at: '2026-12-19T09:00:00Z', participant_id: 'p9', participant_name: 'Ann' }),
    ])
    expect(out.map(s => s.sessionId)).toEqual(['s2', 's1'])
    const s1 = out[1]
    expect(s1.activityCount).toBe(2)
    expect(s1.participants).toEqual([
      { id: 'p1', name: 'Olia', studentId: 'st1', score: 500, correct: 8, total: 10 },
      { id: 'p2', name: 'Guest', studentId: null, score: 100, correct: 1, total: 4 },
    ])
  })

  it('falls back to the first saved result when the start time is missing', () => {
    const [s] = groupSessions([
      row({ session_started_at: null, recorded_at: '2026-12-18T10:09:00Z' }),
      row({ session_started_at: null, recorded_at: '2026-12-18T10:02:00Z', activity_index: 1 }),
    ])
    expect(s.at).toBe('2026-12-18T10:02:00Z')
  })
})

describe('sessionDetail', () => {
  it('builds participants × activities in activity order', () => {
    const d = sessionDetail([
      row({ activity_index: 2, activity_title: 'Match', score: 50, correct: 2, total: 3 }),
      row({ activity_index: 0, activity_title: 'TF', score: 30 }),
    ])
    expect(d.activities.map(a => a.title)).toEqual(['TF', 'Match'])
    expect(d.participants[0].cells[2]).toEqual({ score: 50, correct: 2, total: 3 })
    expect(d.participants[0].cells[1]).toBeUndefined()
  })
})

describe('correctLabel', () => {
  it('shows a count only when there is one', () => {
    expect(correctLabel(7, 10)).toBe('7/10')
    expect(correctLabel(null, 10)).toBe('')
    expect(correctLabel(0, 0)).toBe('')
  })
})

describe('studentLessons', () => {
  it('one lesson per session, latest result per activity, newest first', () => {
    const out = studentLessons([
      row({ participant_id: 'p1', score: 100, correct: 1, total: 4, recorded_at: '2026-12-18T10:05:00Z' }),
      row({ participant_id: 'p2', score: 300, correct: 3, total: 4, recorded_at: '2026-12-18T10:20:00Z' }),
      row({ activity_index: 1, activity_title: 'B', score: 50, correct: 5, total: 6 }),
      row({ session_id: 's2', session_started_at: '2026-12-19T08:00:00Z' }),
    ])
    expect(out.map(l => l.sessionId)).toEqual(['s2', 's1'])
    expect(out[1].activities).toEqual([
      { index: 0, title: 'A', score: 300, correct: 3, total: 4 },
      { index: 1, title: 'B', score: 50, correct: 5, total: 6 },
    ])
    expect([out[1].correct, out[1].total]).toEqual([8, 10])
  })
})

describe('sessionSummary', () => {
  it('class share, hardest activity, students under 60%', () => {
    const s = sessionSummary(sessionDetail([
      row({ participant_id: 'p1', participant_name: 'Olia', correct: 4, total: 4 }),
      row({ participant_id: 'p1', participant_name: 'Olia', activity_index: 1, activity_title: 'B', correct: 3, total: 6 }),
      row({ participant_id: 'p2', participant_name: 'Max', correct: 2, total: 4 }),
      row({ participant_id: 'p2', participant_name: 'Max', activity_index: 1, activity_title: 'B', correct: 1, total: 6 }),
      row({ participant_id: 'p3', participant_name: 'Talk', activity_index: 2, activity_title: 'Debate' }),
    ]))
    expect(s.classPercent).toBe(50)
    expect(s.hardest).toEqual({ index: 1, title: 'B', percent: 33 })
    expect(s.struggling).toEqual([{ id: 'p2', name: 'Max', percent: 30 }])
  })
  it('nothing counted → empty summary', () => {
    expect(sessionSummary(sessionDetail([row({})]))).toEqual({ classPercent: null, hardest: null, struggling: [] })
  })
})

describe('onePerLesson', () => {
  it('keeps the newest attended run of a lesson and counts the runs', () => {
    const out = onePerLesson([
      { sessionId: 's3', lessonId: 'A', missed: true },
      { sessionId: 's2', lessonId: 'A' },
      { sessionId: 'sB', lessonId: 'B' },
      { sessionId: 's1', lessonId: 'A' },
    ])
    expect(out.map(e => [e.sessionId, e.times])).toEqual([['s2', 2], ['sB', 1]])
  })
})
