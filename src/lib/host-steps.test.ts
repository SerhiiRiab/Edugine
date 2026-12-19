import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { MECHANICS } from '@/lib/mechanics/registry'
import { HOST_STEPS, hostStepFor, hostStepKey } from './host-steps'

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
