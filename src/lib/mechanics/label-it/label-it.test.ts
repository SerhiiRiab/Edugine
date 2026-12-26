import { describe, expect, it } from 'vitest'
import { toSelfTestActivity } from '@/lib/self-test/safe-items'
import { gradeItemAnswer } from '@/lib/self-test/grading'
import { labelItPictures, parseLabelItLine, pictureStarts, pointOf, validateLabelItItem } from './core'

describe('label_it', () => {
  it('parses a line: word, point, options in any order', () => {
    expect(parseLabelItLine('kettle/electric kettle | 32, 55')).toEqual({ text: 'kettle/electric kettle', x: 32, y: 55 })
    expect(parseLabelItLine('platform | new | 10.5 80 | type | extra: ticket, train')).toEqual({
      text: 'platform', x: 10.5, y: 80, new_picture: true, type: true, extras: ['ticket', 'train'],
    })
    expect(parseLabelItLine('kettle')).toBeNull()
    expect(parseLabelItLine('kettle | 120, 5')).toBeNull()
    expect(parseLabelItLine('kettle | 30, 5 | something odd')).toBeNull()
  })

  it('validates items', () => {
    expect(validateLabelItItem({ text: 'sink', x: 0, y: 100 })).toBe(true)
    expect(validateLabelItItem({ text: '', x: 1, y: 1 })).toBe(false)
    expect(validateLabelItItem({ text: 'sink', x: -1, y: 1 })).toBe(false)
    expect(validateLabelItItem({ text: 'sink', x: 1, y: 1, image_url: 'https://evil.example/x.jpg' })).toBe(false)
  })

  it('groups points into pictures with a word bank', () => {
    const items = [
      { text: 'kettle/electric kettle', x: 1, y: 1, extras: ['spoon', 'Sink'] },
      { text: 'sink', x: 2, y: 2 },
      { text: 'platform', x: 3, y: 3, new_picture: true, type: true },
      { text: 'ticket office', x: 4, y: 4 },
    ]
    expect(pictureStarts(items)).toEqual([0, 0, 2, 2])
    const pics = labelItPictures(items)
    expect(pics).toHaveLength(2)
    expect(pics[0].bank).toEqual(['kettle', 'Sink', 'spoon'])
    expect(pics[0].type).toBe(false)
    expect(pics[1].type).toBe(true)
    expect(pics[1].points).toEqual([2, 3])
    expect(pointOf(items, 3)?.number).toBe(2)
  })

  it('sends tests the picture, points and bank, never which word is right', () => {
    const act = toSelfTestActivity('label_it', [
      { id: 'a', data: { text: 'kettle', x: 10, y: 20, extras: ['spoon'] } },
      { id: 'b', data: { text: 'sink', x: 30, y: 40 } },
      { id: 'c', data: { text: 'platform', x: 5, y: 5, new_picture: true, type: true } },
    ] as never, () => 'x')
    if (act.kind !== 'items') throw new Error('items expected')
    expect(act.items[1]).toMatchObject({ id: 'b', point: 2, points: [{ x: 10, y: 20 }, { x: 30, y: 40 }] })
    expect([...(act.items[1].bank ?? [])].sort()).toEqual(['kettle', 'sink', 'spoon'])
    expect(act.items[2].bank).toBeUndefined()
    expect(JSON.stringify(act.items[2])).not.toContain('platform')
    expect(JSON.stringify(act)).not.toContain('"text"')
    expect(gradeItemAnswer({ mechanic: 'label_it', text: 'Sink' }, { text: 'sink' })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'label_it', text: 'kettle' }, { text: 'sink' })).toBe(false)
  })
})
