import { describe, expect, it } from 'vitest'
import { MECHANICS } from '@/lib/mechanics/registry'
import { validateLessonImport, validateSetEdit, allowedModes, type ImportOptions } from './core'

const opts: ImportOptions = { mechanics: MECHANICS, canSetMapCodes: false, knownMapCodes: ['G11', 'G11.3', 'V2'] }
const admin: ImportOptions = { ...opts, canSetMapCodes: true }

const base = (activities: unknown[], extra: Record<string, unknown> = {}) => ({ title: 'Past Simple', activities, ...extra })

describe('validateLessonImport', () => {
  it('accepts every mechanic\'s own bulk-import example', () => {
    for (const [id, def] of Object.entries(MECHANICS)) {
      const bulk = def.bulkImport
      if (!bulk?.enabled) continue
      const sep = bulk.defaultSeparator
      const text = typeof bulk.placeholder === 'function' ? bulk.placeholder(sep) : bulk.placeholder
      const r = validateLessonImport(base([{ mechanic: id, title: id, lines: text }]), opts)
      expect(r.ok, `${id}: ${JSON.stringify(!r.ok && r.errors)}`).toBe(true)
    }
  })

  it('refuses a Dialogue Path whose jump goes nowhere or back', () => {
    const nowhere = validateLessonImport(base([{ mechanic: 'dialogue_path', title: 'D', lines: ['A: Hi | *Hello -> nope | Hey'] }]), opts)
    expect(nowhere.ok).toBe(false)
    const back = validateLessonImport(base([{ mechanic: 'dialogue_path', title: 'D', lines: ['#a A: Hi | *Hello | Hey', 'A: And? | *Fine -> a | Bad'] }]), opts)
    expect(!back.ok && back.errors[0].message).toMatch(/goes back/)
  })

  it('refuses a Find the Mistake item with no word to tap (a missing word)', () => {
    const lines = validateLessonImport(base([{ mechanic: 'find_the_mistake', title: 'F', lines: [
      'Usually I am taking the bus. | Usually I take the bus.',
      'She going to school. | She is going to school.',
    ] }]), opts)
    expect(lines.ok).toBe(false)
    if (!lines.ok) expect(lines.errors).toEqual([expect.objectContaining({ activity: 1, line: 2, message: expect.stringContaining('no word to tap') })])
    const items = validateLessonImport(base([{ mechanic: 'find_the_mistake', title: 'F', items: [
      { incorrect: 'I have went home.', correct: 'I have gone home.' },
      { incorrect: 'He is late.', correct: 'He is late.' },
    ] }]), opts)
    expect(items.ok).toBe(false)
    if (!items.ok) expect(items.errors).toEqual([expect.objectContaining({ item: 2 })])
    // Correct the Mistake takes a missing word as it is.
    expect(validateLessonImport(base([{ mechanic: 'correct_the_mistake', title: 'C', lines: 'She going. | She is going.' }]), opts).ok).toBe(true)
  })

  it('builds a plan with items, tags, modes and defaults', () => {
    const r = validateLessonImport(base([
      { mechanic: 'fill_the_gap', title: 'Gaps', lines: ['I **am/\'m** from Kyiv. {A7 G3}', '', 'She ___ home. | went'] },
      { mechanic: 'content_block:reading', title: 'Text', items: [{ text: 'Once upon a time' }] },
      { mechanic: 'true_false', title: 'TF', mode: 'vote', lines: 'The sky is blue | T' },
    ], { level: 'b1', language: 'en' }), opts)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const [gaps, text, tf] = r.plan.activities
    expect(r.plan.level).toBe('B1')
    expect(gaps.items).toHaveLength(2)
    expect(gaps.items[0]).toMatchObject({ item_code: 'A7', cluster_code: 'G3' })
    expect(gaps.items[0].data).not.toHaveProperty('item_code')
    expect(gaps.mode).toBe('individual')
    expect(text.mechanic_id).toBe('content_block')
    expect(text.items[0].data).toMatchObject({ type: 'text', text: 'Once upon a time', videoUrl: '' })
    expect(tf.mode).toBe('vote')
  })

  it('reports every bad line with activity and line numbers, and writes nothing', () => {
    const r = validateLessonImport(base([
      { mechanic: 'speed_match', title: 'Pairs', lines: ['apple, яблуко', 'no separator here', 'dog, пес'] },
      { mechanic: 'fill_the_gap', title: 'Gaps', lines: ['I like {@G11.3} cats | x'] },
      { mechanic: 'nope', title: 'X', lines: ['a'] },
    ]), opts)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ activity: 1, line: 2 }),
      expect.objectContaining({ activity: 2, line: 1 }),
      expect.objectContaining({ activity: 3, message: expect.stringContaining('Unknown mechanic') }),
    ]))
  })

  it('checks modes, lines vs items, a single lesson board and limits', () => {
    expect(allowedModes('speed_match')).toEqual(['individual'])
    expect(allowedModes('talk_time')).toEqual(['shared'])
    const r = validateLessonImport(base([
      { mechanic: 'speed_match', title: 'A', mode: 'shared', lines: 'a, b' },
      { mechanic: 'speed_match', title: 'B', lines: 'a, b', items: [{ front: 'a', back: 'b' }] },
      { mechanic: 'lesson_board', title: 'Board' },
      { mechanic: 'lesson_board', title: 'Board 2' },
    ]), opts)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors.map(e => e.activity)).toEqual([1, 2, 4])
    // bulk mechanics also take "items" (that is what an export gives back)
    expect(validateLessonImport(base([{ mechanic: 'speed_match', title: 'B', items: [{ front: 'a', back: 'b' }] }]), opts).ok).toBe(true)
    // content_block with no items gets one empty-but-typed reading → needs text
    const empty = validateLessonImport(base([{ mechanic: 'content_block:reading', title: 'R' }]), opts)
    expect(empty.ok).toBe(false)
    const many = validateLessonImport(base(Array.from({ length: 41 }, (_, i) => ({ mechanic: 'speed_match', title: `${i}`, lines: 'a, b' }))), opts)
    expect(many.ok).toBe(false)
  })

  it('checks items for multiple choice, word bank and readings', () => {
    const r = validateLessonImport(base([
      { mechanic: 'multiple_choice', title: 'MC', items: [
        { question: 'Q?', options: ['a', 'b'], correctIndex: 1 },
        { question: 'Q?', options: ['a', 'b'], correctIndex: 2 },
      ] },
      { mechanic: 'word_bank', title: 'WB', items: [{ text: 'I ___ it.', blanks: [{ answer: 'like' }], wordBank: ['like', 'hate'] }] },
      { mechanic: 'content_block:video', title: 'Video', items: [{ text: '' }] },
      { mechanic: 'lesson_board', title: 'Board', items: [] },
    ]), opts)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors.map(e => [e.activity, e.item])).toEqual([[1, 2], [4, undefined]])
    // an empty video is only a warning (old lessons have them)
    expect(r.warnings).toEqual(['Activity 3: Item 1: the video has no "videoUrl".'])
  })

  it('map codes: admin only, unknown codes are errors', () => {
    const tutor = validateLessonImport(base([{ mechanic: 'speed_match', title: 'A', lines: 'a, b' }], { map_codes: ['G11.3'] }), opts)
    expect(tutor.ok && tutor.plan.map_codes).toBeUndefined()
    expect(tutor.warnings[0]).toContain('only an admin')
    const ok = validateLessonImport(base([{ mechanic: 'speed_match', title: 'A', lines: 'a, b' }], { map_codes: ['g11.3', 'G11'] }), admin)
    expect(ok.ok && ok.plan.map_codes).toEqual(['G11', 'G11.3'])
    const bad = validateLessonImport(base([{ mechanic: 'speed_match', title: 'A', lines: 'a, b' }], { map_codes: ['Z9'] }), admin)
    expect(bad.ok).toBe(false)
  })

  it('activity ids: only when editing, unique, lesson board kept as is', () => {
    const id = '0b6c3f0e-6a51-4d2b-9a57-1f0a2b3c4d5e'
    const acts = [
      { id, mechanic: 'speed_match', title: 'A', lines: 'a, b' },
      { id: '1b6c3f0e-6a51-4d2b-9a57-1f0a2b3c4d5e', mechanic: 'lesson_board', title: 'Board' },
      { mechanic: 'speed_match', title: 'New', lines: 'c, d' },
    ]
    expect(validateLessonImport(base(acts), opts).ok).toBe(false)
    const edit = validateLessonImport(base(acts), { ...opts, allowIds: true })
    expect(edit.ok).toBe(true)
    if (!edit.ok) return
    expect(edit.plan.activities.map(a => [a.set_id, a.keep_items])).toEqual([[id, undefined], ['1b6c3f0e-6a51-4d2b-9a57-1f0a2b3c4d5e', true], [undefined, undefined]])
    const twice = validateLessonImport(base([acts[0], acts[0]]), { ...opts, allowIds: true })
    expect(twice.ok && twice.plan.activities.map(a => a.set_id)).toEqual([id, undefined])
    expect(twice.warnings[0]).toContain('new copy')
  })

  it('rejects a missing title, bad level and non-object bodies', () => {
    expect(validateLessonImport(null, opts).ok).toBe(false)
    const r = validateLessonImport({ level: 'X9', activities: [] }, opts)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors).toHaveLength(3)
  })
})

describe('validateSetEdit', () => {
  const mechanics = MECHANICS
  it('keeps the title when left out and parses lines', () => {
    const r = validateSetEdit({ lines: ['cat, кіт'] }, { mechanics, mechanic: 'speed_match', currentTitle: 'Animals' })
    expect(r.ok && r.title).toBe('Animals')
    expect(r.ok && r.items?.length).toBe(1)
  })
  it("refuses another mechanic and a lesson board", () => {
    expect(validateSetEdit({ mechanic: 'sorting', items: [] }, { mechanics, mechanic: 'speed_match', currentTitle: 'x' }).ok).toBe(false)
    expect(validateSetEdit({}, { mechanics, mechanic: 'lesson_board', currentTitle: 'x' }).ok).toBe(false)
  })
  it('Reading / Video: exactly one item, filled with defaults', () => {
    const one = validateSetEdit({ items: [{ videoUrl: 'https://youtu.be/x', discussionQuestions: ['Why?'] }] },
      { mechanics, mechanic: 'content_block:video', currentTitle: 'Video' })
    expect(one.ok && one.items?.[0].data.type).toBe('video')
    const two = validateSetEdit({ items: [{ videoUrl: 'a' }, { videoUrl: 'b' }] },
      { mechanics, mechanic: 'content_block:video', currentTitle: 'Video' })
    expect(two.ok).toBe(false)
  })
  it('description only: items and title kept, CRLF normalised', () => {
    const r = validateSetEdit({ description: 'I think...\r\nI agree because...\n' },
      { mechanics, mechanic: 'speed_debate', currentTitle: 'Debate' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.items).toBeUndefined()
      expect(r.title).toBe('Debate')
      expect(r.description).toBe('I think...\nI agree because...')
    }
  })
  it('description with items; null clears; left out = kept', () => {
    const both = validateSetEdit({ description: 'Scenario', lines: ['Cats are better than dogs.'] },
      { mechanics, mechanic: 'speed_debate', currentTitle: 'Debate' })
    expect(both.ok && both.items?.length).toBe(1)
    expect(both.ok && both.description).toBe('Scenario')
    const cleared = validateSetEdit({ description: null }, { mechanics, mechanic: 'speed_debate', currentTitle: 'Debate' })
    expect(cleared.ok && cleared.description).toBe('')
    const kept = validateSetEdit({ lines: ['A.'] }, { mechanics, mechanic: 'speed_debate', currentTitle: 'Debate' })
    expect(kept.ok && 'description' in kept).toBe(false)
  })
  it('refuses an empty body, a non-text or too long description, a bad title', () => {
    const o = { mechanics, mechanic: 'speed_debate', currentTitle: 'Debate' }
    expect(validateSetEdit({}, o).ok).toBe(false)
    expect(validateSetEdit({ description: 5 }, o).ok).toBe(false)
    expect(validateSetEdit({ description: 'x'.repeat(10001) }, o).ok).toBe(false)
    expect(validateSetEdit({ title: '', description: 'x' }, o).ok).toBe(false)
    expect(validateSetEdit({ title: 'New name' }, o).ok).toBe(true)
  })
})

describe('vocabulary (111)', () => {
  const act = [{ mechanic: 'true_false', title: 'TF', lines: 'The sky is blue | T' }]
  it('absent → not in the plan (an edit keeps the words); [] → cleared', () => {
    const r1 = validateLessonImport(base(act), opts)
    expect(r1.ok && r1.plan.vocabulary).toBe(undefined)
    const r2 = validateLessonImport(base(act, { vocabulary: [] }), opts)
    expect(r2.ok && r2.plan.vocabulary).toEqual([])
  })
  it('any author may set it; errors and warnings are prefixed', () => {
    const ok = validateLessonImport(base(act, { vocabulary: [{ word: 'delay', meaning: 'затримка' }, { word: 'Delay', meaning: 'x' }] }), opts)
    expect(ok.ok && ok.plan.vocabulary).toHaveLength(2)
    expect(ok.warnings).toEqual(['Vocabulary: Word 2: "Delay" is already in the list.'])
    const bad = validateLessonImport(base(act, { vocabulary: [{ word: 'commute' }] }), opts)
    expect(!bad.ok && bad.errors).toEqual([{ message: 'Vocabulary: Word 1 (commute): "meaning" is required.' }])
    const many = validateLessonImport(base(act, { vocabulary: Array.from({ length: 41 }, (_, i) => ({ word: `w${i}`, meaning: 'm' })) }), opts)
    expect(many.ok).toBe(false)
  })
})

describe('vocabulary_after (115)', () => {
  const two = [
    { mechanic: 'true_false', title: 'Warm-up', lines: 'The sky is blue | T' },
    { mechanic: 'true_false', title: 'Main', lines: 'Grass is red | F' },
  ]
  it('absent → not in the plan; a whole number 0–100 is kept', () => {
    const r1 = validateLessonImport(base(two), opts)
    expect(r1.ok && r1.plan.vocabulary_after).toBe(undefined)
    const r2 = validateLessonImport(base(two, { vocabulary_after: 0 }), opts)
    expect(r2.ok && r2.plan.vocabulary_after).toBe(0)
    const r3 = validateLessonImport(base(two, { vocabulary_after: 1 }), opts)
    expect(r3.ok && r3.plan.vocabulary_after).toBe(1)
    expect(r3.warnings).toEqual([])
  })
  it('rejects other values', () => {
    for (const v of [-1, 1.5, 101, '1']) {
      expect(validateLessonImport(base(two, { vocabulary_after: v }), opts).ok).toBe(false)
    }
  })
  it('warns when it is not before any activity', () => {
    const r = validateLessonImport(base(two, { vocabulary_after: 2 }), opts)
    expect(r.ok).toBe(true)
    expect(r.warnings).toHaveLength(1)
  })
})

describe('student_pitch (123)', () => {
  const act = [{ mechanic: 'true_false', title: 'Warm-up', lines: 'The sky is blue | T' }]
  it('absent → not in the plan; null clears; an object by language is kept', () => {
    const r1 = validateLessonImport(base(act), opts)
    expect(r1.ok && r1.plan.student_pitch).toBe(undefined)
    const r2 = validateLessonImport(base(act, { student_pitch: null }), opts)
    expect(r2.ok && r2.plan.student_pitch).toEqual({})
    const r3 = validateLessonImport(base(act, { student_pitch: { uk: '  Суботній ранок у кафе. ' } }), opts)
    expect(r3.ok && r3.plan.student_pitch).toEqual({ uk: 'Суботній ранок у кафе.' })
  })
  it('rejects bad values', () => {
    for (const v of ['текст', ['a'], { ukr: 'x' }, { uk: 'x'.repeat(301) }]) {
      expect(validateLessonImport(base(act, { student_pitch: v }), opts).ok).toBe(false)
    }
  })
})

describe('swipe_labels (PUT /api/sets/<id>)', () => {
  const mechanics = MECHANICS as unknown as ImportOptions['mechanics']
  it('sets the labels alone, items kept', () => {
    const r = validateSetEdit({ swipe_labels: { left: ' Myth ', right: 'Fact' } }, { mechanics, mechanic: 'swipe_battle', currentTitle: 'Facts' })
    expect(r.ok && r.swipe_labels).toEqual({ left: 'Myth', right: 'Fact' })
    expect(r.ok && r.items).toBeUndefined()
  })
  it('a side left out = default ("")', () => {
    const r = validateSetEdit({ swipe_labels: { right: 'Safe' } }, { mechanics, mechanic: 'swipe_battle', currentTitle: 'Jobs' })
    expect(r.ok && r.swipe_labels).toEqual({ left: '', right: 'Safe' })
  })
  it('refuses other mechanics and long labels', () => {
    expect(validateSetEdit({ swipe_labels: { left: 'a' } }, { mechanics, mechanic: 'true_false', currentTitle: 'T' }).ok).toBe(false)
    expect(validateSetEdit({ swipe_labels: { left: 'x'.repeat(41) } }, { mechanics, mechanic: 'swipe_battle', currentTitle: 'T' }).ok).toBe(false)
    expect(validateSetEdit({ swipe_labels: 'Myth' }, { mechanics, mechanic: 'swipe_battle', currentTitle: 'T' }).ok).toBe(false)
  })
})
