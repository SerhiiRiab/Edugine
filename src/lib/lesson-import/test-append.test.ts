import { describe, expect, it } from 'vitest'
import { MECHANICS } from '@/lib/mechanics/registry'
import { validateTestAppend, type TestActivity } from './test-append'

const acts: TestActivity[] = [
  { id: '11111111-1111-1111-1111-111111111111', mechanic: 'content_block:reading', title: 'Вступ', itemCodes: [], shared: false },
  { id: '22222222-2222-2222-2222-222222222222', mechanic: 'fill_the_gap', title: 'Fill the Gap', itemCodes: ['A1', 'A3'], shared: false },
  { id: '33333333-3333-3333-3333-333333333333', mechanic: 'word_choice', title: 'Word Choice', itemCodes: ['A6'], shared: true },
]
const opts = { mechanics: MECHANICS, canSetMapCodes: false, knownMapCodes: [], activities: acts, knownItemCodes: ['A1', 'A3', 'A6', 'C1', 'C13'] }

describe('validateTestAppend', () => {
  it('appends tagged lines to an existing activity and adds new activities at the end', () => {
    const r = validateTestAppend({
      append_items: [{ id: acts[1].id, lines: 'Not only **did she finish** (she / finish) it. {C1 G17}' }],
      add_activities: [
        { mechanic: 'content_block:reading', title: 'Текст C1', items: [{ text: 'A text.' }] },
        { mechanic: 'true_false', title: 'T/F', lines: 'One | T {C13 R2}\nTwo | F {C13 R2}' },
      ],
    }, opts)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.plan.append[0]).toMatchObject({ set_id: acts[1].id, items: [{ item_code: 'C1', cluster_code: 'G17' }] })
    expect(r.plan.activities.map(a => a.mechanic_id)).toEqual(['content_block', 'true_false'])
    expect(r.plan.activities[1].items).toHaveLength(2) // two statements, one item code
    expect(r.warnings).toEqual([])
  })

  it('refuses a code already in the test, an unknown activity, a text block, a shared activity', () => {
    const r = validateTestAppend({
      append_items: [
        { id: acts[1].id, lines: 'I **am** here. {A1 G1}' },
        { id: '99999999-9999-9999-9999-999999999999', lines: 'x **y** {C2 G17}' },
        { id: acts[0].id, items: [{ text: 'more' }] },
        { id: acts[2].id, lines: 'I ___ it. | do | do, make {C4 G18}' },
      ],
    }, opts)
    expect(r.ok).toBe(false)
    if (r.ok) return
    const msgs = r.errors.map(e => e.message).join('\n')
    expect(msgs).toMatch(/A1 is already used/)
    expect(msgs).toMatch(/not an activity of this test/)
    expect(msgs).toMatch(/holds one item/)
    expect(msgs).toMatch(/also used in another lesson/)
  })

  it('the same code in two new activities is refused; a code the map lacks is a warning', () => {
    const r = validateTestAppend({
      add_activities: [
        { mechanic: 'fill_the_gap', title: 'a', lines: 'I **am** here. {C9 L8}' },
        { mechanic: 'fill_the_gap', title: 'b', lines: 'You **are** here. {C9 L8}' },
      ],
    }, opts)
    expect(r.ok).toBe(false)
    const ok = validateTestAppend({ add_activities: [{ mechanic: 'fill_the_gap', title: 'a', lines: 'I **am** here. {X1 G1}' }] }, opts)
    expect(ok.ok).toBe(true)
    expect(ok.warnings.join()).toMatch(/X1 is not in the map/)
  })

  it('needs something to add and a bad line reports where', () => {
    expect(validateTestAppend({}, opts).ok).toBe(false)
    const r = validateTestAppend({ append_items: [{ id: acts[1].id, lines: 'no blank here' }] }, opts)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0].append).toBe(1)
  })
})
