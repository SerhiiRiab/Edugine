import { describe, expect, it } from 'vitest'
import { recommendByCluster, recommendForCluster, type RecCluster, type RecLesson } from './recommend'

const g12: RecCluster = {
  code: 'G12', level: 'B1',
  nodes: [
    { code: 'G12.1', level: 'B1', state: 'knows', canDo: 'who / which' },
    { code: 'G12.3', level: 'B1+', state: 'border', canDo: 'omit the pronoun' },
    { code: 'G12.4', level: 'B2', state: 'fog', canDo: 'non-defining' },
  ],
}
const L = (id: string, codes: string[], level = 'B1', slug: string | null = null): RecLesson =>
  ({ id, title: id, level, cover_image_url: null, slug, map_codes: codes })

describe('recommendForCluster', () => {
  it('puts lessons on skills still to learn first, then the whole topic, then review', () => {
    const r = recommendForCluster(g12, [
      L('review', ['G12.1']),
      L('topic', ['G12']),
      L('two', ['G12.3', 'G12.4']),
      L('one', ['G12.4', 'G3']),
      L('other', ['G3']),
    ])
    expect(r.map(x => x.id)).toEqual(['two', 'one', 'topic'])
    expect(r[0].trains).toBe(2)
    expect(r[0].skills).toEqual(['omit the pronoun', 'non-defining'])
  })

  it('lists skills to learn first for a whole-topic lesson, and passes the description', () => {
    const [card] = recommendForCluster(g12, [{ ...L('t', ['G12']), description: 'About relatives.' }])
    expect(card.skills).toEqual(['omit the pronoun', 'non-defining', 'who / which'])
    expect(card.description).toBe('About relatives.')
  })

  it('breaks ties by level closest to the topic, then title', () => {
    const r = recommendForCluster(g12, [L('c', ['G12.3'], 'B2'), L('b', ['G12.3'], 'B1'), L('a', ['G12.3'], 'B1')])
    expect(r.map(x => x.id)).toEqual(['a', 'b', 'c'])
  })

  it('links only lessons with a public slug and sends no codes', () => {
    const [card] = recommendForCluster(g12, [L('x', ['G12'], 'B1', 'relatives')])
    expect(card.href).toBe('/lessons/relatives')
    expect(card.trains).toBe(2)
    expect(JSON.stringify(card)).not.toContain('G12')
  })

  it('skips topics with no lesson', () => {
    expect(recommendByCluster([g12, { code: 'L3', level: 'B1', nodes: [] }], [L('x', ['G12.4'])])).toEqual({
      G12: [expect.objectContaining({ id: 'x' })],
    })
  })
})
