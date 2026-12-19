import { describe, expect, it } from 'vitest'
import { studentBlurb, validatePitch } from './lesson-pitch'

describe('validatePitch', () => {
  it('accepts language codes, trims, clears with null', () => {
    expect(validatePitch({ uk: '  Кафе   і рахунок. ' })).toEqual({ pitch: { uk: 'Кафе і рахунок.' }, errors: [] })
    expect(validatePitch(null)).toEqual({ pitch: {}, errors: [] })
    expect(validatePitch({ ukr: 'x' }).errors).toHaveLength(1)
    expect(validatePitch({ uk: 'x'.repeat(301) }).errors[0]).toMatch(/at most 300/)
    expect(validatePitch('text').errors).toHaveLength(1)
  })
})

describe('studentBlurb', () => {
  const desc = 'Practise would like and offers through a busy Saturday at the Corner Café. A nut allergy and a wrong bill. A practical A2 English lesson on ordering food. Ideal for adult learners.'
  it('prefers the pitch in the student language', () => {
    expect(studentBlurb({ uk: 'Суботній ранок у кафе.' }, desc)).toBe('Суботній ранок у кафе.')
  })
  it('drops the SEO / teacher sentences from the description', () => {
    expect(studentBlurb(null, desc)).toBe('Practise would like and offers through a busy Saturday at the Corner Café. A nut allergy and a wrong bill.')
  })
  it('returns null with nothing to show', () => {
    expect(studentBlurb({}, '')).toBeNull()
    expect(studentBlurb(null, 'A practical B1 lesson. Ideal for tutors.')).toBeNull()
  })
})
