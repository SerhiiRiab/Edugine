import { describe, expect, it } from 'vitest'
import {
  dialoguePathLine, dialoguePathProblems, endingForMood, moodAfter, nextIndex, parseDialoguePathLine,
  START_MOOD, validateDialoguePathItem, hasJumps, stepLabel, pathIntro, stepStats, stepsToDiscuss, reactionPauseMs,
} from './core'
import type { DialoguePathItem, DialogueStep } from './types'

const step1 = 'scene: You arrive at the hotel late at night. | Receptionist: Good evening! How can I help? | *Hi, I have a booking under Kim. => Of course, one moment. | ~Room. Kim. => Er… under Kim? | Give me my key. => Excuse me? -> angry | tip: Greet and give your name.'

describe('parseDialoguePathLine', () => {
  it('reads a step with scene, qualities, reactions, a jump and a tip', () => {
    const s = parseDialoguePathLine(step1) as DialogueStep
    expect(s.scene).toBe('You arrive at the hotel late at night.')
    expect(s.speaker).toBe('Receptionist')
    expect(s.choices.map(c => c.quality)).toEqual(['best', 'ok', 'poor'])
    expect(s.choices[0].reaction).toBe('Of course, one moment.')
    expect(s.choices[2]).toEqual({ text: 'Give me my key.', quality: 'poor', reaction: 'Excuse me?', go: 'angry' })
    expect(s.tip).toBe('Greet and give your name.')
  })
  it('reads a key and an ending', () => {
    expect(parseDialoguePathLine('#angry end poor | No room tonight | The manager asks you to leave.'))
      .toEqual({ key: 'angry', ending: 'poor', title: 'No room tonight', line: 'The manager asks you to leave.' })
  })
  it('refuses a step without a best reply or with one reply', () => {
    expect(parseDialoguePathLine('A: Hi | ~Hello | Hey')).toBeNull()
    expect(parseDialoguePathLine('A: Hi | *Hello')).toBeNull()
  })
  it('round-trips through the line', () => {
    const s = parseDialoguePathLine(`#start ${step1}`)!
    expect(parseDialoguePathLine(dialoguePathLine(s))).toEqual(s)
  })
})

describe('playing', () => {
  const items: DialoguePathItem[] = [
    parseDialoguePathLine(step1)!,
    parseDialoguePathLine('Receptionist: Here is your key. | *Thank you! | ~OK.')!,
    parseDialoguePathLine('end good | Welcome! | You get the room.')!,
    parseDialoguePathLine('#angry end poor | Oops | No room.')!,
  ]
  it('goes to the next step, skipping endings, or jumps by key', () => {
    const s = items[0] as DialogueStep
    expect(nextIndex(items, 0, s.choices[0])).toBe(1)
    expect(nextIndex(items, 0, s.choices[2])).toBe(3)
    expect(nextIndex(items, 1, (items[1] as DialogueStep).choices[0])).toBeNull()
  })
  it('mood picks the ending, nearest tone when missing', () => {
    expect(moodAfter(START_MOOD, 'best')).toBe(70)
    expect(moodAfter(10, 'poor')).toBe(0)
    expect(endingForMood(items, 80)?.title).toBe('Welcome!')
    expect(endingForMood(items, 10)?.title).toBe('Oops')
    expect(endingForMood(items, 50)?.title).toBe('Welcome!')
  })
  it('finds path problems', () => {
    expect(dialoguePathProblems(items)).toEqual([])
    const back = [parseDialoguePathLine('#a A: Hi | *Hello -> a | Hey')!]
    expect(dialoguePathProblems(back)[0]).toMatch(/goes back/)
    expect(dialoguePathProblems([items[2]])).toHaveLength(2)
    expect(dialoguePathProblems([parseDialoguePathLine('A: Hi | *Hello -> nope | Hey')!])[0]).toMatch(/no item/)
  })
  it('validates stored items', () => {
    expect(validateDialoguePathItem({ speaker: 'A', line: 'Hi', choices: [{ text: 'x', quality: 'best' }, { text: 'y', quality: 'bad' }] })).toBe(false)
    expect(validateDialoguePathItem({ key: 'Bad Key', ending: 'good', title: 't', line: 'l' })).toBe(false)
  })
})

import { keepDialogueAudio } from './core'
import { gradeItemAnswer, isSkippedAnswer } from '@/lib/self-test/grading'
import { toSelfTestActivity } from '@/lib/self-test/safe-items'
import { correctText, givenText, itemCountsForScore, promptText } from '@/lib/homework/core'

describe('homework and tests', () => {
  const step = { scene: 'At the hotel.', speaker: 'Receptionist', line: 'How can I help?', tip: 'secret tip',
    choices: [{ text: 'Give me my key.', quality: 'poor', reaction: 'Excuse me?' }, { text: 'Hi, I have a booking.', quality: 'best', reaction: 'Sure.' }] }
  const ending = { ending: 'good', title: 'Welcome', line: 'You get the room.' }

  it('grades the best reply only', () => {
    expect(gradeItemAnswer({ mechanic: 'dialogue_path', choice: 1 }, step, {})).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'dialogue_path', choice: 0 }, step, {})).toBe(false)
    expect(isSkippedAnswer({ mechanic: 'dialogue_path', choice: null })).toBe(true)
  })
  it('sends steps without quality, reactions, tips or endings', () => {
    const a = toSelfTestActivity('dialogue_path', [{ id: 's', data: step }, { id: 'e', data: ending }], () => '')
    expect(a.kind).toBe('items')
    if (a.kind !== 'items') return
    expect(a.items.map(i => i.id)).toEqual(['s'])
    const json = JSON.stringify(a)
    for (const secret of ['best', 'poor', 'Excuse me?', 'secret tip', 'Welcome']) expect(json).not.toContain(secret)
    expect(a.items[0].scene).toBe('At the hotel.')
  })
  it('homework texts and counts', () => {
    expect(promptText('dialogue_path', step)).toBe('Receptionist: How can I help?')
    expect(correctText('dialogue_path', step)).toBe('Hi, I have a booking.')
    expect(givenText({ mechanic: 'dialogue_path', choice: 0 }, step)).toBe('Give me my key.')
    expect(itemCountsForScore('dialogue_path', step)).toBe(true)
    expect(itemCountsForScore('dialogue_path', ending)).toBe(false)
  })
  it('keeps recordings when a line is re-parsed', () => {
    const prev = { ...step, audio_url: 'a.mp3', choices: [{ ...step.choices[0], audio_url: 'r.mp3' }, step.choices[1]] } as never
    const next = parseDialoguePathLine('Receptionist: How can I help? | Give me my key. => Excuse me? | *Hi! => Sure.')!
    const kept = keepDialogueAudio(prev, next) as DialogueStep
    expect(kept.audio_url).toBe('a.mp3')
    expect(kept.choices[0].audio_url).toBe('r.mp3')
    expect(kept.choices[1].audio_url).toBeUndefined()
  })
})

describe('helpers for the screens', () => {
  const plain = [
    parseDialoguePathLine('scene: A shop. | Customer: Hi! | *Hello! | Yes?')!,
    parseDialoguePathLine('Customer: Can I pay by card? | *Of course. | No.')!,
    parseDialoguePathLine('end good | Happy | They buy it.')!,
  ]
  it('labels the step with a total only when the route has no jumps', () => {
    expect(stepLabel(plain, 2)).toBe('Step 2 of 2')
    expect(hasJumps(plain)).toBe(false)
    const jumpy = [parseDialoguePathLine(step1)!, ...plain]
    expect(hasJumps(jumpy)).toBe(true)
    expect(stepLabel(jumpy, 2)).toBe('Step 2')
  })
  it('introduces the speaker and the scene of the first step', () => {
    expect(pathIntro(plain)).toEqual({ speaker: 'Customer', scene: 'A shop.' })
  })
  it('counts best replies per step and flags hard steps', () => {
    const stats = stepStats(plain, [
      [{ index: 0, quality: 'best' }, { index: 1, quality: 'poor' }],
      [{ index: 0, quality: 'best' }, { index: 1, quality: 'ok' }],
    ])
    expect(stats).toEqual([{ index: 0, reached: 2, bestShare: 1 }, { index: 1, reached: 2, bestShare: 0 }])
    expect(stepsToDiscuss(stats)).toEqual([1])
  })
})

describe('reactionPauseMs', () => {
  it('gives time to read the reaction, capped', () => {
    expect(reactionPauseMs(undefined)).toBe(400)
    expect(reactionPauseMs('  ')).toBe(400)
    expect(reactionPauseMs('Oh… OK.')).toBe(1200 + 45 * 7)
    expect(reactionPauseMs('x'.repeat(200))).toBe(4000)
  })
})
