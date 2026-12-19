import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { MECHANICS } from '@/lib/mechanics/registry'
import {
  HOST_TIPS, LESSON_WORDS_TIP_KEY, MAX_HIDDEN_HOST_TIPS,
  cleanHiddenTips, hostTipKey, hostTipKeysFor, shouldShowTip,
} from './host-tips'

describe('HOST_TIPS', () => {
  it('has a tip for every mechanic in every mode it runs in, and the words step', () => {
    const expected = Object.keys(MECHANICS).flatMap(hostTipKeysFor)
    for (const key of expected) expect(HOST_TIPS[key], key).toBeDefined()
    expect(HOST_TIPS[LESSON_WORDS_TIP_KEY]).toBeDefined()
    // …and nothing else: no tip for a mode a mechanic can't run in.
    expect(Object.keys(HOST_TIPS).sort()).toEqual([...expected, LESSON_WORDS_TIP_KEY].sort())
  })

  it('every tip lists its buttons, each with what it does', () => {
    for (const [key, t] of Object.entries(HOST_TIPS)) {
      expect(t.buttons.length, key).toBeGreaterThan(0)
      for (const [label, what] of t.buttons) {
        expect(label.trim() && what.trim(), `${key}: ${label}`).toBeTruthy()
        expect(what.length, key).toBeLessThanOrEqual(120)
      }
    }
  })

  it('every tip has a title and three short lines', () => {
    for (const [key, t] of Object.entries(HOST_TIPS)) {
      for (const line of [t.title, t.students, t.you, t.next]) {
        expect(line.trim(), key).not.toBe('')
        expect(line.length, key).toBeLessThanOrEqual(200)
      }
    }
  })

  it('names only buttons and labels that exist in the code', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f)
        if (statSync(p).isDirectory()) walk(p)
        else if (p.endsWith('.tsx')) files.push(p)
      }
    }
    for (const d of ['src/lib/mechanics', 'src/components/tutor', 'src/components/play']) walk(d)
    const code = files.map(f => readFileSync(f, 'utf8')).join('\n').replace(/&apos;/g, '\'')
    for (const [key, t] of Object.entries(HOST_TIPS)) {
      for (const [, label] of [t.you, t.next].join(' ').matchAll(/"([^"]+)"/g)) {
        const probe = label.replace(/n\/N /, '')  // «n/N answered» is built from numbers
        expect(code.includes(probe), `${key}: "${label}"`).toBe(true)
      }
      // Button labels (a lowercase one, like «a student's card», is no label).
      for (const [label] of t.buttons.filter(([l]) => !/^[a-z]/.test(l))) {
        expect(code.includes(label), `${key}: button "${label}"`).toBe(true)
      }
    }
  })
})

describe('hostTipKey', () => {
  it('uses the mode the activity really runs in', () => {
    expect(hostTipKey('true_false', 'vote')).toBe('true_false:vote')
    expect(hostTipKey('roleplay_quest', 'individual')).toBe('roleplay_quest:shared')
    expect(hostTipKey('fill_the_gap', null)).toBe('fill_the_gap:individual')
    expect(hostTipKey('sorting', 'shared')).toBe('sorting:shared')
  })
})

describe('shouldShowTip', () => {
  const on = { off: false, hidden: [] as string[] }
  it('shows a known tip by default', () => {
    expect(shouldShowTip('sorting:shared', on)).toBe(true)
    expect(shouldShowTip(LESSON_WORDS_TIP_KEY, on)).toBe(true)
  })
  it('never for no key or an unknown one', () => {
    expect(shouldShowTip(null, on)).toBe(false)
    expect(shouldShowTip('nope:individual', on)).toBe(false)
  })
  it('not when tips are off, the tip is hidden or dismissed', () => {
    expect(shouldShowTip('sorting:shared', { off: true, hidden: [] })).toBe(false)
    expect(shouldShowTip('sorting:shared', { off: false, hidden: ['sorting:shared'] })).toBe(false)
    expect(shouldShowTip('sorting:shared', on, new Set(['sorting:shared']))).toBe(false)
    expect(shouldShowTip('sorting:individual', { off: false, hidden: ['sorting:shared'] })).toBe(true)
  })
})

describe('cleanHiddenTips', () => {
  it('keeps known keys once, at most 100', () => {
    expect(cleanHiddenTips(['sorting:shared', 'x', 'sorting:shared', 5, LESSON_WORDS_TIP_KEY]))
      .toEqual(['sorting:shared', LESSON_WORDS_TIP_KEY])
    expect(cleanHiddenTips(null)).toEqual([])
    const all = Object.keys(HOST_TIPS)
    expect(cleanHiddenTips([...all, ...all]).length).toBe(Math.min(all.length, MAX_HIDDEN_HOST_TIPS))
  })
})
