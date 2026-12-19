// Append-only edits of a student test (/test/<slug>, e.g. My English Map):
// POST /api/lessons/<id>/test-append. Pure validation (tested); the write is
// append_student_test() (120), one transaction.
//
// A student test is never edited in place through the API (PUT refuses it):
// students may be in the middle of it, and their answers and maps point at
// its items. Appending is safe: nothing already there changes, so this only
// lets an admin
//   • add lines (items) at the end of an existing activity, and
//   • add new activities at the end of the lesson.
// Item tags {CODE CLUSTER} work as in the bulk import. A code already used in
// the test is refused (the adaptive test would mix two items under one code);
// a code the map doesn't know is only a warning (the test ignores such items
// until map_items has the code).

import { validateLessonImport, type ImportError, type ImportOptions, type PlanActivity, type PlanItem } from './core'

export interface TestActivity {
  /** The activity's content set id. */
  id: string
  /** Catalog mechanic id as the export gives it (content_block:reading…). */
  mechanic: string
  title: string
  /** Item codes already in this activity. */
  itemCodes: string[]
  /** Also used by another lesson: appending would change that lesson too. */
  shared: boolean
}

export interface TestAppendPlan {
  append: { set_id: string; title: string; items: PlanItem[] }[]
  activities: PlanActivity[]
}

export type TestAppendResult =
  | { ok: true; plan: TestAppendPlan; warnings: string[] }
  | { ok: false; errors: (ImportError & { append?: number })[]; warnings: string[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const NO_APPEND = new Set(['content_block', 'lesson_board'])

export function validateTestAppend(
  body: unknown,
  opts: ImportOptions & { activities: readonly TestActivity[]; knownItemCodes: readonly string[] },
): TestAppendResult {
  const errors: (ImportError & { append?: number })[] = []
  const warnings: string[] = []
  if (!isObj(body)) return { ok: false, errors: [{ message: 'The body must be a JSON object.' }], warnings }
  const appendRaw = body.append_items ?? []
  const addRaw = body.add_activities ?? []
  if (!Array.isArray(appendRaw) || !Array.isArray(addRaw)) {
    return { ok: false, errors: [{ message: '"append_items" and "add_activities" must be arrays.' }], warnings }
  }
  if (appendRaw.length === 0 && addRaw.length === 0) {
    return { ok: false, errors: [{ message: 'Nothing to add: give "append_items" and/or "add_activities".' }], warnings }
  }

  // ── Lines added to existing activities ──
  const append: TestAppendPlan['append'] = []
  appendRaw.forEach((raw, i) => {
    const n = i + 1
    if (!isObj(raw)) { errors.push({ append: n, message: 'Each entry of "append_items" must be an object.' }); return }
    const act = opts.activities.find(a => a.id === raw.id)
    if (!act) { errors.push({ append: n, message: `"id" ${String(raw.id ?? '')} is not an activity of this test.` }); return }
    const mechanicId = act.mechanic.split(':')[0]
    if (NO_APPEND.has(mechanicId)) { errors.push({ append: n, message: `Activity "${act.title}" (${act.mechanic}) holds one item; add a new activity instead.` }); return }
    if (act.shared) { errors.push({ append: n, message: `Activity "${act.title}" is also used in another lesson; appending would change it there too.` }); return }
    const { id: _id, ...rest } = raw
    const r = validateLessonImport({ title: 'x', activities: [{ ...rest, mechanic: act.mechanic, title: act.title }] }, opts)
    warnings.push(...r.warnings.map(w => `append_items ${n}: ${w}`))
    if (!r.ok) { errors.push(...r.errors.map(e => ({ ...e, activity: undefined, append: n }))); return }
    const items = r.plan.activities[0].items
    if (items.length === 0) { errors.push({ append: n, message: 'No items to add.' }); return }
    append.push({ set_id: act.id, title: act.title, items })
  })

  // ── New activities at the end ──
  let activities: PlanActivity[] = []
  if (addRaw.length > 0) {
    const r = validateLessonImport({ title: 'x', activities: addRaw }, opts)
    warnings.push(...r.warnings.map(w => `add_activities: ${w}`))
    if (!r.ok) errors.push(...r.errors)
    else activities = r.plan.activities
  }

  // ── Item codes: one item (or one True/False group) per code in the whole test ──
  const owner = new Map<string, string>() // code → where it lives
  for (const a of opts.activities) for (const c of a.itemCodes) owner.set(c, `activity "${a.title}"`)
  const known = new Set(opts.knownItemCodes)
  const check = (items: PlanItem[], where: string, mechanicId: string, label: (k: number) => string) => {
    const here = new Set<string>()
    items.forEach((it, k) => {
      const c = it.item_code
      if (!c) return
      const prev = owner.get(c)
      // Several True/False statements under one code in the same new activity = one item (A30).
      const sameGroup = here.has(c) && mechanicId === 'true_false'
      if (prev && !sameGroup) errors.push({ message: `${label(k)}: item code ${c} is already used in ${prev}.` })
      else if (!known.has(c) && !here.has(c)) warnings.push(`${label(k)}: item code ${c} is not in the map yet (map_items); the test skips it until it is.`)
      here.add(c)
      owner.set(c, where)
    })
  }
  append.forEach((a, i) => {
    const act = opts.activities.find(x => x.id === a.set_id)!
    check(a.items, `append_items ${i + 1}`, act.mechanic.split(':')[0], k => `append_items ${i + 1}, item ${k + 1}`)
  })
  activities.forEach((a, i) => check(a.items, `add_activities ${i + 1}`, a.mechanic_id, k => `add_activities ${i + 1}, item ${k + 1}`))

  if (errors.length) return { ok: false, errors, warnings }
  return { ok: true, plan: { append, activities }, warnings }
}
