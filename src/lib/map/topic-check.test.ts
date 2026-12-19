import { describe, expect, it } from 'vitest'
import { canOfferTopicCheck, topicCheckPrevious, topicCheckResult, latestResponses, nextTopicItem, remainingByCluster, topicCheckQueue, TOPIC_CHECK_MAX } from './topic-check'
import { loadMap } from './test-seed'

const map = loadMap()
const setD = map.items.filter(i => i.item_code.startsWith('D'))

describe('topic check (125)', () => {
  it('is offered for every state but firm knows (passive / fading too: production items can move them)', () => {
    expect(canOfferTopicCheck('fog', false)).toBe(true)
    expect(canOfferTopicCheck('border', false)).toBe(true)
    expect(canOfferTopicCheck('knows', true)).toBe(true)
    expect(canOfferTopicCheck('knows', false)).toBe(false)
    expect(canOfferTopicCheck('passive', false)).toBe(true)
    expect(canOfferTopicCheck('fading', false)).toBe(true)
  })

  it('queues the topic\'s set D items, production first, without ones answered before', () => {
    const q = topicCheckQueue(setD, 'G15', new Set())
    expect(q.map(i => i.item_code)).toHaveLength(5)
    expect(q.slice(0, 3).every(i => i.kind === 'production')).toBe(true)
    expect(q.slice(3).every(i => i.kind === 'recognition')).toBe(true)
    const again = topicCheckQueue(setD, 'G15', new Set(['D2', 'D1']))
    expect(again.map(i => i.item_code)).not.toContain('D2')
    expect(again).toHaveLength(3)
    for (const c of new Set(setD.map(i => i.cluster_code))) expect(topicCheckQueue(setD, c, new Set()).length).toBeLessThanOrEqual(TOPIC_CHECK_MAX)
  })

  it('walks the queue and counts parts by item', () => {
    const q = topicCheckQueue(setD, 'G1', new Set())
    expect(nextTopicItem(q, new Map())).toEqual({ done: false, itemCode: q[0].item_code, part: 1, parts: q.length })
    const answered = new Map(q.slice(0, 2).map(i => [i.item_code, true] as const))
    expect(nextTopicItem(q, answered)).toMatchObject({ itemCode: q[2].item_code, part: 3 })
    expect(nextTopicItem(q, new Map(q.map(i => [i.item_code, false] as const)))).toEqual({ done: true })
  })

  it('counts what is left per topic', () => {
    const left = remainingByCluster(setD, new Set(['D1', 'D2']))
    expect(left.G15).toBe(3)
    expect(left.G16).toBe(5)
    expect(left.G8).toBe(5) // wave 2 (126)
    expect(left.F1).toBeUndefined()
  })

  it('takes the latest session\'s answer per item and combines one session\'s rows', () => {
    const known = new Set(['A1', 'A30', 'D1'])
    const r = latestResponses([
      { session_id: 's1', item_code: 'A1', auto_correct: false },
      { session_id: 's1', item_code: 'A30', auto_correct: true },
      { session_id: 's1', item_code: 'A30', auto_correct: false },
      { session_id: 's1', item_code: 'X9', auto_correct: true },
      { session_id: 's2', item_code: 'A1', auto_correct: true },
      { session_id: 's2', item_code: 'D1', auto_correct: null },
    ], known)
    expect(r.get('A1')).toBe(true)
    expect(r.get('A30')).toBe(false)
    expect(r.get('D1')).toBe(null)
    expect(r.has('X9')).toBe(false)
  })

  it('a mistake after «схоже, знаєте» is «Ростете», not «Забувається»', () => {
    const prev = topicCheckPrevious([
      { cluster_code: 'G3', state: 'knows', provisional: true },
      { cluster_code: 'G1', state: 'knows', provisional: false },
      { cluster_code: 'G2', state: 'border', provisional: false },
    ])
    expect(prev).toEqual({ G1: 'knows', G2: 'border' })
  })

  it('a mistake makes the topic «Ростете» even when the main test would say fog', () => {
    const fog = { state: 'fog' as const, provisional: false, contradiction: false, untested: false }
    expect(topicCheckResult(fog, [true, false]).state).toBe('border')
    expect(topicCheckResult(fog, [null, null]).state).toBe('fog')
    const knows = { ...fog, state: 'knows' as const }
    expect(topicCheckResult(knows, [true])).toBe(knows)
  })
})
