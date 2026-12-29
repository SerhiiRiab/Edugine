import { describe, expect, it } from 'vitest'
import { canCarryActivityVideo, checkActivityVideo, readActivityVideo } from './activity-video'

describe('activity video («Watch again»)', () => {
  it('reads a YouTube link from the config', () => {
    expect(readActivityVideo({ videoUrl: 'https://youtu.be/Wx3vsYuB65I' })).toBe('https://youtu.be/Wx3vsYuB65I')
    expect(readActivityVideo({ videoUrl: ' https://www.youtube.com/watch?v=abc ' })).toBe('https://www.youtube.com/watch?v=abc')
  })
  it('ignores missing, empty and non-YouTube links', () => {
    expect(readActivityVideo(null)).toBeUndefined()
    expect(readActivityVideo({})).toBeUndefined()
    expect(readActivityVideo({ videoUrl: '' })).toBeUndefined()
    expect(readActivityVideo({ videoUrl: 'https://vimeo.com/1' })).toBeUndefined()
    expect(readActivityVideo({ videoUrl: 5 })).toBeUndefined()
  })
  it('never shows one on Reading / Video or the board', () => {
    expect(canCarryActivityVideo('content_block')).toBe(false)
    expect(canCarryActivityVideo('lesson_board')).toBe(false)
    expect(canCarryActivityVideo('word_bank')).toBe(true)
    expect(readActivityVideo({ videoUrl: 'https://youtu.be/x' }, 'content_block')).toBeUndefined()
  })
  it('checks what authors send', () => {
    expect(checkActivityVideo('https://youtu.be/x', 'word_bank')).toEqual({ videoUrl: 'https://youtu.be/x' })
    expect(checkActivityVideo('', 'word_bank')).toEqual({ videoUrl: null })
    expect(checkActivityVideo(null, 'word_bank')).toEqual({ videoUrl: null })
    expect(checkActivityVideo('https://example.com/v.mp4', 'word_bank')).toHaveProperty('error')
    expect(checkActivityVideo('https://youtu.be/x', 'content_block')).toHaveProperty('error')
    expect(checkActivityVideo(42, 'word_bank')).toHaveProperty('error')
  })
})
