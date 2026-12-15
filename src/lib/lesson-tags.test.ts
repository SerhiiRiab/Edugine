import { describe, expect, it } from 'vitest'
import { normalizeTags, splitTag } from './lesson-tags'

describe('lesson tags', () => {
  it('strips punctuation and #, splits on commas', () => {
    expect(splitTag('#clothes.')).toEqual(['clothes'])
    expect(splitTag('speaking, roleplay')).toEqual(['speaking', 'roleplay'])
    expect(splitTag('  Business   English! ')).toEqual(['business english'])
    expect(splitTag(' , . ')).toEqual([])
  })
  it('keeps inner punctuation', () => {
    expect(splitTag('b1+')).toEqual(['b1+'])
    expect(splitTag('small-talk')).toEqual(['small-talk'])
    expect(splitTag("o'clock")).toEqual(["o'clock"])
  })
  it('dedupes and caps', () => {
    expect(normalizeTags(['Travel', 'travel.', 'speaking, travel'])).toEqual(['travel', 'speaking'])
    expect(normalizeTags(Array.from({ length: 20 }, (_, i) => `t${i}`))).toHaveLength(15)
  })
})
