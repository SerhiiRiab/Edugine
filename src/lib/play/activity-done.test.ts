import { describe, expect, it } from 'vitest'
import { activityDoneSummary } from './activity-done'

describe('activityDoneSummary', () => {
  it('shows right out of total, no points', () => {
    const s = activityDoneSummary({ correct: 8, incorrect: 6, totalCards: 14 }, 'fill_the_gap')
    expect(s).toMatchObject({ kind: 'scored', correct: 8, total: 14, headline: 'Good work!', detail: '8 of 14 right.' })
  })
  it('fits the line to the result', () => {
    expect(activityDoneSummary({ correct: 9, incorrect: 1 }, 'true_false').headline).toBe('Excellent work!')
    const low = activityDoneSummary({ correct: 2, incorrect: 8 }, 'true_false')
    expect(low.headline).toBe('Nice effort!')
    expect(low.detail).toContain('go over the tricky ones')
  })
  it('word cards are about knowing, use the word about doing', () => {
    expect(activityDoneSummary({ correct: 5, incorrect: 3 }, 'word_cards').detail).toBe('You knew 5 of 8 words.')
    expect(activityDoneSummary({ correct: 4, incorrect: 1 }, 'use_the_word')).toMatchObject({ kind: 'plain', detail: '4 of 5 cards done.' })
  })
  it('no result (a speaking activity) is a plain well done', () => {
    expect(activityDoneSummary(null, 'talk_time').kind).toBe('plain')
    expect(activityDoneSummary({ correct: 0, incorrect: 0, totalCards: 0 }, 'taboo').kind).toBe('plain')
  })
})
