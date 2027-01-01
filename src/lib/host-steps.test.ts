import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { MECHANICS } from '@/lib/mechanics/registry'
import { HOST_STEPS, hostGuideFor, hostStepFor, hostStepKey } from './host-steps'
import { HOST_TIPS, LESSON_WORDS_TIP_KEY } from './host-tips'

describe('HOST_STEPS', () => {
  it('covers real mechanics only, each step with what happens and what moves on', () => {
    for (const [mechanic, steps] of Object.entries(HOST_STEPS)) {
      expect(MECHANICS[mechanic as keyof typeof MECHANICS], mechanic).toBeDefined()
      for (const [key, step] of Object.entries(steps)) {
        expect(step.title && step.now && step.next, `${mechanic}.${key}`).toBeTruthy()
      }
    }
  })

  it('names only buttons that exist in the panels', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f)
        if (statSync(p).isDirectory()) walk(p)
        else if (p.endsWith('.tsx')) files.push(p)
      }
    }
    walk('src/lib/mechanics')
    const code = files.map(f => readFileSync(f, 'utf8')).join('\n').replace(/&apos;/g, '\'')
    for (const [mechanic, steps] of Object.entries(HOST_STEPS)) {
      for (const [key, step] of Object.entries(steps)) {
        for (const [, label] of [step.now, step.next, step.optional ?? ''].join(' ').matchAll(/"([^"]+)"/g)) {
          expect(code.includes(label), `${mechanic}.${key}: "${label}"`).toBe(true)
        }
      }
    }
  })
})

describe('hostStepFor', () => {
  it('follows the phase of a step-by-step activity', () => {
    expect(hostStepFor('jigsaw_reading', { phase: 'read' })).toMatchObject({ title: 'Reading', index: 2, total: 4 })
    expect(hostStepFor('jigsaw_reading', { phase: 'read' })?.optional).toContain('countdown')
    expect(hostStepFor('jigsaw_reading', { phase: 'done' })).toMatchObject({ index: 4, total: 4 })
    expect(hostStepFor('predict_verify', { phase: 'predict' })?.next).toContain('"Reveal Text"')
    expect(hostStepFor('hidden_role', { phase: 2, status: 'active' })).toMatchObject({ title: 'Discussion', index: 3, total: 5 })
    expect(hostStepFor('mission_briefing', { phase: 3, status: 'active' })?.title).toBe('Verdict')
    expect(hostStepFor('case_study', { kind: 'case_study', open: 0, finished: false })).toMatchObject({ title: 'Read the case', index: 1, total: 2 })
    expect(hostStepFor('case_study', { kind: 'case_study', open: 3, finished: false })?.next).toContain('"Open next stage →"')
  })

  it('reads the right step from other states', () => {
    expect(hostStepKey('content_block', { status: 'active', discussionIndex: null, tfIndex: null })).toBe('material')
    expect(hostStepKey('content_block', { status: 'active', discussionIndex: 0, tfIndex: null })).toBe('discussion')
    expect(hostStepKey('content_block', { status: 'active', discussionIndex: null, tfIndex: 1 })).toBe('tf')
    expect(hostStepKey('talk_time', { status: 'active', timerRunning: true })).toBe('speaking')
    expect(hostStepKey('talk_time', { status: 'active', timerRunning: false })).toBe('idle')
    expect(hostStepKey('roleplay_quest', { status: 'claiming' })).toBe('claiming')
    expect(hostStepKey('elevator_pitch', { phase: 'setup' })).toBe('setup')
  })

  it('nothing when finished, unknown or without state', () => {
    expect(hostStepFor('hidden_role', { phase: 4, status: 'finished' })).toBeNull()
    expect(hostStepFor('talk_time', { status: 'finished' })).toBeNull()
    expect(hostStepFor('speed_debate', { status: 'finished' })).toBeNull()
    expect(hostStepFor('fill_the_gap', { phase: 'playing' })).toBeNull()
    expect(hostStepFor('jigsaw_reading', null)).toBeNull()
    expect(hostStepFor(null, { phase: 'read' })).toBeNull()
  })
})

describe('hostGuideFor', () => {
  it('uses the steps of a step-by-step activity', () => {
    expect(hostGuideFor('jigsaw_reading', 'shared', { phase: 'read' })).toMatchObject({ title: 'Reading', index: 2, total: 4 })
  })
  it('shows «Done» once a step-by-step activity is finished', () => {
    expect(hostGuideFor('talk_time', 'shared', { status: 'finished' })).toMatchObject({ title: 'Done', index: 2, total: 2 })
  })
  it('falls back to the tip before the state arrives and for every other activity', () => {
    expect(hostGuideFor('talk_time', 'shared', null)).toMatchObject({ title: HOST_TIPS['talk_time:shared'].title, total: 1 })
    expect(hostGuideFor('sorting', 'shared', undefined)).toMatchObject({
      title: HOST_TIPS['sorting:shared'].title, now: HOST_TIPS['sorting:shared'].students,
      next: HOST_TIPS['sorting:shared'].next, index: 1, total: 1,
    })
    expect(hostGuideFor('true_false', 'vote', null)?.title).toBe(HOST_TIPS['true_false:vote'].title)
    expect(hostGuideFor(null, null, null)).toBeNull()
  })
  it('has a guide for every activity and mode', () => {
    for (const key of Object.keys(HOST_TIPS)) {
      if (key === LESSON_WORDS_TIP_KEY) continue
      const [m, mode] = key.split(':')
      expect(hostGuideFor(m, mode, null), key).not.toBeNull()
    }
  })
})

describe('content_block material step', () => {
  it('says read for a text and watch for a video', () => {
    const base = { status: 'active', discussionIndex: null, tfIndex: null }
    expect(hostStepFor('content_block', { ...base, content: { type: 'text' } })?.now).toBe('Students read the text.')
    expect(hostStepFor('content_block', { ...base, content: { type: 'video' } })?.now).toBe('Students watch the video.')
  })
})
