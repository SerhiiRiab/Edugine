import { describe, expect, it } from 'vitest'
import { doneLessons, programOrder, programStep } from './plan-core'

describe('schedule plan', () => {
  it('a lesson is done when at least half of the group had results in one session', () => {
    const hits = [
      { sessionId: 's1', lessonId: 'L1', studentId: 'a' }, { sessionId: 's1', lessonId: 'L1', studentId: 'b' },
      { sessionId: 's2', lessonId: 'L2', studentId: 'a' }, // one of four: someone did it alone
      { sessionId: 's3', lessonId: 'L3', studentId: 'x' }, // not a member
    ]
    expect([...doneLessons(hits, ['a', 'b', 'c', 'd'])]).toEqual(['L1'])
    expect([...doneLessons(hits, ['a'])].sort()).toEqual(['L1', 'L2'])
  })
  it('the next lesson skips done and skipped ones; one that did not happen stays next', () => {
    const order = ['L1', 'L2', 'L3', 'L4']
    expect(programStep(order, new Set(['L1']), new Set())).toMatchObject({ nextId: 'L2', position: 2, done: 1 })
    expect(programStep(order, new Set(['L1']), new Set(['L2']))).toMatchObject({ nextId: 'L3', position: 3, skipped: 1 })
    expect(programStep(order, new Set(order), new Set())).toMatchObject({ nextId: null, done: 4 })
  })
  it('orders modules first, then lessons in no module', () => {
    expect(programOrder([{ id: 'm2', position: 2 }, { id: 'm1', position: 1 }], [
      { lessonId: 'free', moduleId: null, orderIndex: 0 },
      { lessonId: 'b', moduleId: 'm2', orderIndex: 0 },
      { lessonId: 'a2', moduleId: 'm1', orderIndex: 1 },
      { lessonId: 'a1', moduleId: 'm1', orderIndex: 0 },
    ])).toEqual(['a1', 'a2', 'b', 'free'])
  })
})

describe('suggestions', () => {
  it('finds lessons for a topic and the weakest topics of a group', async () => {
    const { lessonsForTopic, weakTopics } = await import('./plan-core')
    const lessons = [{ id: '1', title: 'B', mapCodes: ['G11.1'] }, { id: '2', title: 'A', mapCodes: ['G11', 'G11.3'] }, { id: '3', title: 'C', mapCodes: ['G1'] }, { id: '4', title: 'D', mapCodes: ['G110'] }]
    expect(lessonsForTopic('G11', lessons, new Set())).toEqual([{ id: '2', title: 'A' }, { id: '1', title: 'B' }])
    expect(lessonsForTopic('G11', lessons, new Set(['2']))).toEqual([{ id: '1', title: 'B' }])
    expect(weakTopics([
      { studentId: 'a', cluster: 'G3', state: 'border' }, { studentId: 'b', cluster: 'G3', state: 'fading' },
      { studentId: 'a', cluster: 'G5', state: 'border' }, { studentId: 'a', cluster: 'G1', state: 'knows' },
    ])).toEqual([{ cluster: 'G3', students: 2 }, { cluster: 'G5', students: 1 }])
  })
})

describe('previous lesson', () => {
  it('is the latest session that happened for the group', async () => {
    const { lastLesson } = await import('./plan-core')
    const hits = [
      { sessionId: 's1', lessonId: 'L1', studentId: 'a', at: '2026-12-20T10:00:00Z', hostId: 't' },
      { sessionId: 's1', lessonId: 'L1', studentId: 'b', at: '2026-12-20T10:05:00Z', hostId: 't' },
      { sessionId: 's2', lessonId: 'L2', studentId: 'a', at: '2026-12-22T10:00:00Z', hostId: 't' }, // alone: not the group's
      { sessionId: 's3', lessonId: 'L3', studentId: 'b', at: '2026-12-21T10:00:00Z', hostId: 't' },
      { sessionId: 's3', lessonId: 'L3', studentId: 'c', at: '2026-12-21T10:00:00Z', hostId: 't' },
    ]
    expect(lastLesson(hits, ['a', 'b', 'c', 'd'])).toMatchObject({ sessionId: 's3', lessonId: 'L3' })
    expect(lastLesson([], ['a'])).toBeNull()
  })
})
