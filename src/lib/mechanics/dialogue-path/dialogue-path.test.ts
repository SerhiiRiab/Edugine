import { describe, expect, it } from 'vitest'
import {
  dialoguePathLine, dialoguePathProblems, endingForMood, moodAfter, nextIndex, parseDialoguePathLine,
  START_MOOD, validateDialoguePathItem,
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
