import { describe, expect, it } from 'vitest'
import { parseTranslateItLine, sourceText, usesTiles, validateTranslateItItem } from './core'
import { toSelfTestActivity } from '@/lib/self-test/safe-items'
import { gradeItemAnswer } from '@/lib/self-test/grading'

describe('translate_it', () => {
  it('parses a line: sentence, answer, extras, typing, note', () => {
    expect(parseTranslateItLine("Я чекаю вже годину. | I've been waiting for an hour./I have been waiting for an hour.")).toEqual({
      source: { uk: 'Я чекаю вже годину.' }, text: "I've been waiting for an hour./I have been waiting for an hour.",
    })
    expect(parseTranslateItLine('Де вокзал? | Where is the station? | extra: does, it | Present Simple questions')).toEqual({
      source: { uk: 'Де вокзал?' }, text: 'Where is the station?', extras: ['does', 'it'], note: 'Present Simple questions',
    })
    expect(parseTranslateItLine('Привіт | Hello | type')).toEqual({ source: { uk: 'Привіт' }, text: 'Hello', tiles: false })
    expect(parseTranslateItLine('Тільки речення')).toBeNull()
    expect(parseTranslateItLine(' | Hello')).toBeNull()
  })

  it('validates items, localizable source', () => {
    expect(validateTranslateItItem({ source: { uk: 'Привіт' }, text: 'Hello' })).toBe(true)
    expect(validateTranslateItItem({ source: { uk: 'Привіт', pl: 'Cześć' }, text: 'Hello', extras: ['hi'] })).toBe(true)
    expect(validateTranslateItItem({ source: {}, text: 'Hello' })).toBe(false)
    expect(validateTranslateItItem({ source: { uk: '  ' }, text: 'Hello' })).toBe(false)
    expect(validateTranslateItItem({ source: { Ukrainian: 'Привіт' }, text: 'Hello' })).toBe(false)
    expect(validateTranslateItItem({ source: 'Привіт', text: 'Hello' })).toBe(false)
    expect(validateTranslateItItem({ source: { uk: 'Привіт' }, text: '' })).toBe(false)
  })

  it('shows the student language, else the default, else any', () => {
    expect(sourceText({ uk: 'Привіт', pl: 'Cześć' }, 'pl')).toBe('Cześć')
    expect(sourceText({ uk: 'Привіт' }, 'pl')).toBe('Привіт')
    expect(sourceText({ de: 'Hallo' })).toBe('Hallo')
    expect(sourceText(null)).toBe('')
  })

  it('uses tiles unless told to type', () => {
    expect(usesTiles({})).toBe(true)
    expect(usesTiles({ tiles: false })).toBe(false)
  })

  it('never sends the English to a test or homework, and grades on the server', () => {
    const act = toSelfTestActivity('translate_it', [
      { id: 'a', data: { source: { uk: 'Я живу в Києві.' }, text: 'I live in Kyiv.', extras: ['am'] } },
      { id: 'b', data: { source: { uk: 'Де ти?' }, text: 'Where are you?', tiles: false } },
    ] as never, () => 'x')
    expect(act.kind).toBe('items')
    const json = JSON.stringify(act)
    expect(json).not.toContain('Kyiv.')
    expect(json).not.toContain('Where are you')
    expect(json).toContain('Я живу в Києві.')
    if (act.kind !== 'items') return
    expect([...(act.items[0].tiles ?? [])].sort()).toEqual(['I', 'Kyiv', 'am', 'in', 'live'].sort())
    expect(act.items[1].tiles).toBeUndefined()
    expect(gradeItemAnswer({ mechanic: 'translate_it', text: 'I live in Kyiv' }, { text: 'I live in Kyiv.' })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'translate_it', text: 'I am live in Kyiv' }, { text: 'I live in Kyiv.' })).toBe(false)
    expect(gradeItemAnswer({ mechanic: 'translate_it', text: '' }, { text: 'I live in Kyiv.' })).toBe(null)
  })
})
