import { describe, expect, it } from 'vitest'
import { structureRows, validateProgramInput } from './program-core'

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const L3 = '33333333-3333-4333-8333-333333333333'
const M1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

describe('validateProgramInput', () => {
  it('accepts a program with modules and ungrouped lessons', () => {
    const r = validateProgramInput(
      { title: ' B1 ', visibility: 'private', modules: [{ title: 'Module 1', lessons: [L1, L2] }], lessons: [L3] },
      { requireTitle: true },
    )
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.title).toBe('B1')
      expect(r.lessonIds).toEqual([L1, L2, L3])
    }
  })

  it('takes lessons as { id } objects from the export', () => {
    const r = validateProgramInput({ lessons: [{ id: L1, title: 'x' }, L2] }, { requireTitle: false })
    expect(r.ok && r.lessonIds).toEqual([L1, L2])
  })

  it('needs a title on create, not on edit', () => {
    expect(validateProgramInput({}, { requireTitle: true }).ok).toBe(false)
    expect(validateProgramInput({}, { requireTitle: false }).ok).toBe(true)
  })

  it('refuses a lesson listed twice, a bad id, a module without a title, a bad visibility', () => {
    const r = validateProgramInput(
      { modules: [{ title: '', lessons: [L1] }, { id: 'x', title: 'M', lessons: ['nope'] }], lessons: [L1], visibility: 'everyone' },
      { requireTitle: false },
    )
    expect(r.ok).toBe(false)
    if (!r.ok) {
      const paths = r.errors.map(e => e.path)
      expect(paths).toEqual(expect.arrayContaining(['modules[0].title', 'modules[1].id', 'modules[1].lessons[0]', 'lessons', 'visibility']))
    }
  })
})

describe('structureRows', () => {
  const keep = [
    { lesson_id: L1, module_id: M1, order_index: 0 },
    { lesson_id: L3, module_id: null, order_index: 0 },
  ]

  it('builds rows from modules, then ungrouped, order within each group', () => {
    const rows = structureRows({ modules: [{ title: 'A', lessons: [L2, L1] }], lessons: [L3] }, () => M1, keep)
    expect(rows).toEqual([
      { lesson_id: L2, module_id: M1, order_index: 0 },
      { lesson_id: L1, module_id: M1, order_index: 1 },
      { lesson_id: L3, module_id: null, order_index: 0 },
    ])
  })

  it('keeps the ungrouped lessons when only modules are given, minus those moved into a module', () => {
    const rows = structureRows({ modules: [{ title: 'A', lessons: [L3] }] }, () => M1, keep)
    expect(rows).toEqual([{ lesson_id: L3, module_id: M1, order_index: 0 }])
  })

  it('keeps the modules when only ungrouped lessons are given', () => {
    const rows = structureRows({ lessons: [L2] }, () => M1, keep)
    expect(rows).toEqual([
      { lesson_id: L1, module_id: M1, order_index: 0 },
      { lesson_id: L2, module_id: null, order_index: 0 },
    ])
  })
})
