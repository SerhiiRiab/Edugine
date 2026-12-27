import { describe, expect, it } from 'vitest'
import { usesMarkdown } from './reading-text'

describe('usesMarkdown', () => {
  it('a text saved from the toolbar editor is Markdown', () => {
    expect(usesMarkdown('plain text', 'markdown')).toBe(true)
  })
  it('a text that uses Markdown marks is Markdown, even without the flag', () => {
    expect(usesMarkdown('Someone ==shares their screen== – and…')).toBe(true)
    expect(usesMarkdown('## The Seven Deadly Sins\n\nOnline calls…')).toBe(true)
    expect(usesMarkdown('> a quote')).toBe(true)
    expect(usesMarkdown('Say it kindly: *"Sam, I think you\'re on mute."*')).toBe(true)
  })
  it('a legacy text keeps the old parsing', () => {
    expect(usesMarkdown('Plain paragraph.\n\n- one\n- two\n\n**Bold** words.')).toBe(false)
    expect(usesMarkdown('* bullet one\n* bullet two')).toBe(false)
    expect(usesMarkdown('2 * 3 = 6 and 4 * 5 = 20')).toBe(false)
    expect(usesMarkdown('a == b')).toBe(false)
    expect(usesMarkdown(null)).toBe(false)
  })
})
