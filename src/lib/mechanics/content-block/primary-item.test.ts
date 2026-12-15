import { describe, expect, it } from 'vitest'
import { emptyContentBlockItem, hasContentBlockContent, primaryContentBlockItem, contentDisplayTypeFromItems } from './display-type'

const video = { ...emptyContentBlockItem('video'), videoUrl: 'https://youtu.be/x' }

describe('primaryContentBlockItem', () => {
  it('skips an empty preset in front of the real item', () => {
    const items = [
      { id: 'empty', position: 0, data: emptyContentBlockItem('video') },
      { id: 'real', position: 1, data: video },
    ]
    expect(primaryContentBlockItem(items)?.id).toBe('real')
  })
  it('orders by position, not by array order', () => {
    const items = [
      { id: 'second', position: 1, data: video },
      { id: 'first', position: 0, data: { ...video, videoUrl: 'https://youtu.be/y' } },
    ]
    expect(primaryContentBlockItem(items)?.id).toBe('first')
  })
  it('falls back to the first item when all are empty', () => {
    expect(primaryContentBlockItem([{ id: 'a', position: 0, data: emptyContentBlockItem('reading') }])?.id).toBe('a')
    expect(primaryContentBlockItem([])).toBeUndefined()
  })
  it('knows what counts as content', () => {
    expect(hasContentBlockContent(emptyContentBlockItem('video'))).toBe(false)
    expect(hasContentBlockContent({ ...emptyContentBlockItem('reading'), discussionQuestions: ['Why?'] })).toBe(true)
    expect(contentDisplayTypeFromItems([{ ctype: 'video', position: 0 }])).toBe('video')
  })
})
