import { validatePitch, type Pitch } from '@/lib/lesson-pitch'
// Whole-lesson import (POST /api/import/lesson and «Import lesson (JSON)»).
// Pure: JSON in → a validated plan (or every error, numbered) out. Nothing
// here touches the database; lib/lesson-import/server.ts writes the plan with
// import_lesson() (095) in one transaction. Format: docs/lesson-import.md.

import { parseBulkText, SEPARATOR_OPTIONS, type BulkSeparator } from '@/lib/utils/bulk-import-parser'
import { takeItemTag } from '@/lib/item-tags'
import { findTheMistakeProblem } from '@/lib/self-test/grading'
import { dialoguePathProblems } from '@/lib/mechanics/dialogue-path/core'
import { caseStudyProblems } from '@/lib/mechanics/case-study/core'
import { lengthBiasWarning } from '@/lib/mechanics/answer-length'
import { LESSON_TITLE_MAX, LESSON_DESCRIPTION_MAX } from '@/lib/lesson-limits'
import { SWIPE_LABEL_MAX } from '@/lib/swipe-labels'
import { normalizeMapCodes, MAX_MAP_CODES } from '@/lib/map/lesson-codes'
import { validateVocabulary, VOCAB_AFTER_MAX, type VocabEntry } from '@/lib/lesson-vocabulary'
import { allowedModes, defaultMode, type ActivityMode } from '@/lib/mechanics/activity-mode-capabilities'
export { allowedModes, defaultMode }
import {
  CONTENT_BLOCK_ID, emptyContentBlockItem, parseCatalogMechanicId,
} from '@/lib/mechanics/content-block/display-type'
import type { BulkImportConfig } from '@/lib/mechanics/types'

export const IMPORT_LIMITS = {
  bodyBytes: 512 * 1024,
  activities: 40,
  linesPerActivity: 300,
  lineChars: 2000,
  activityTitle: 100,
  setDescription: 10000,
} as const

export const LESSON_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type { ActivityMode } from '@/lib/mechanics/activity-mode-capabilities'

/** What the importer needs to know about a mechanic (registry entry). */
export interface ImportMechanic {
  validateItem: (data: unknown) => boolean
  bulkImport?: Pick<BulkImportConfig, 'enabled' | 'parseLine' | 'defaultSeparator' | 'itemDefaults' | 'correctToggle'>
}

export interface ImportOptions {
  mechanics: Record<string, ImportMechanic>
  /** Admin only (canManageMapCodes); others' map_codes are ignored with a warning. */
  canSetMapCodes: boolean
  /** Valid map codes in map order (loadMapCodeOptions). */
  knownMapCodes: readonly string[]
  /** Editing an existing lesson (PUT): activities may carry "id" = their content set. */
  allowIds?: boolean
}

export interface ImportError {
  /** 1-based activity number; absent for lesson-level errors. */
  activity?: number
  /** 1-based line within "lines". */
  line?: number
  /** 1-based item within "items". */
  item?: number
  message: string
}

export interface PlanItem {
  data: Record<string, unknown>
  item_code?: string
  cluster_code?: string
}

export interface PlanActivity {
  /** Existing content set of this lesson (edit only). */
  set_id?: string
  /** Lesson board kept as is (its drawing is not part of the JSON). */
  keep_items?: boolean
  title: string
  mechanic_id: string
  mode: ActivityMode
  items: PlanItem[]
}

export interface ImportPlan {
  title: string
  description: string
  language: string
  level: string | null
  /** Absent = not given (or not allowed): an edit keeps the lesson's codes. */
  map_codes?: string[]
  /** Lesson vocabulary (111). Absent = not given: an edit keeps the lesson's words. */
  vocabulary?: VocabEntry[]
  /** After which activity the live lesson shows the words (115; 0 = not
   *  automatically). Absent = not given: an import gets the default 1, an
   *  edit keeps the lesson's value. Saved outside import_lesson/update_lesson. */
  vocabulary_after?: number
  /** The student pitch (123) by language code. Absent = not given: an edit
   *  keeps it; {} = cleared. Saved outside import_lesson/update_lesson. */
  student_pitch?: Pitch
  activities: PlanActivity[]
}

export type ImportResult =
  | { ok: true; plan: ImportPlan; warnings: string[] }
  | { ok: false; errors: ImportError[]; warnings: string[] }

/** Modes a mechanic can run in — same rules as the lesson editor. */
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const SEPARATORS = SEPARATOR_OPTIONS.map(o => o.value)
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Validate a whole-lesson JSON. Every problem is reported; nothing partial. */
export function validateLessonImport(input: unknown, opts: ImportOptions): ImportResult {
  const errors: ImportError[] = []
  const warnings: string[] = []

  if (!isObj(input)) {
    return { ok: false, errors: [{ message: 'The body must be a JSON object.' }], warnings }
  }

  // ── Lesson ──
  const title = str(input.title)
  if (!title) errors.push({ message: '"title" is required.' })
  else if (title.length > LESSON_TITLE_MAX) errors.push({ message: `"title" must be ${LESSON_TITLE_MAX} characters or less.` })

  const description = str(input.description)
  if (description.length > LESSON_DESCRIPTION_MAX) {
    errors.push({ message: `"description" must be ${LESSON_DESCRIPTION_MAX} characters or less.` })
  }

  const language = str(input.language) || 'en'
  if (!/^[a-z]{2}(-[A-Za-z]{2})?$/.test(language)) errors.push({ message: '"language" must be a code like "en" or "uk".' })

  let level: string | null = null
  if (input.level !== undefined && input.level !== null && input.level !== '') {
    const l = str(input.level).toUpperCase()
    if ((LESSON_LEVELS as readonly string[]).includes(l)) level = l
    else errors.push({ message: `"level" must be one of ${LESSON_LEVELS.join(', ')}.` })
  }

  let mapCodes: string[] | undefined
  if (input.map_codes !== undefined && input.map_codes !== null) {
    if (!Array.isArray(input.map_codes) || input.map_codes.some(c => typeof c !== 'string')) {
      errors.push({ message: '"map_codes" must be an array of strings like "G11" or "G11.3".' })
    } else if (!opts.canSetMapCodes) {
      if (input.map_codes.length > 0) warnings.push('"map_codes" ignored: only an admin can set map codes.')
    } else {
      const { codes, unknown } = normalizeMapCodes(input.map_codes as string[], opts.knownMapCodes)
      if (unknown.length) errors.push({ message: `Unknown map code${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.` })
      if (input.map_codes.length > MAX_MAP_CODES) errors.push({ message: `At most ${MAX_MAP_CODES} map codes.` })
      mapCodes = codes
    }
  }

  // Student pitch (123): absent = not given; null / {} = clear.
  let studentPitch: Pitch | undefined
  if (input.student_pitch !== undefined) {
    const v = validatePitch(input.student_pitch)
    for (const e of v.errors) errors.push({ message: e })
    if (!v.errors.length) studentPitch = v.pitch
  }

  // Lesson vocabulary (111): any author may set it; null / absent = not given.
  let vocabulary: VocabEntry[] | undefined
  if (input.vocabulary !== undefined && input.vocabulary !== null) {
    const v = validateVocabulary(input.vocabulary)
    for (const e of v.errors) errors.push({ message: `Vocabulary: ${e}` })
    for (const w of v.warnings) warnings.push(`Vocabulary: ${w}`)
    if (!v.errors.length) vocabulary = v.entries
  }

  // Where the words appear in the live lesson (115); null / absent = not given.
  let vocabularyAfter: number | undefined
  if (input.vocabulary_after !== undefined && input.vocabulary_after !== null) {
    const n = input.vocabulary_after
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > VOCAB_AFTER_MAX) {
      errors.push({ message: `"vocabulary_after" must be a whole number from 0 to ${VOCAB_AFTER_MAX} (0 = not automatically).` })
    } else {
      vocabularyAfter = n
    }
  }

  // ── Activities ──
  const rawActs = input.activities
  const activities: PlanActivity[] = []
  if (!Array.isArray(rawActs) || rawActs.length === 0) {
    errors.push({ message: '"activities" must be a non-empty array.' })
  } else if (rawActs.length > IMPORT_LIMITS.activities) {
    errors.push({ message: `At most ${IMPORT_LIMITS.activities} activities per lesson.` })
  } else {
    let boards = 0
    const ids = new Set<string>()
    rawActs.forEach((raw, idx) => {
      const n = idx + 1
      const act = validateActivity(raw, n, opts, errors, warnings)
      if (!act) return
      if (act.mechanic_id === 'lesson_board' && ++boards > 1) {
        errors.push({ activity: n, message: 'A lesson can have only one lesson_board activity.' })
        return
      }
      if (act.set_id) {
        if (ids.has(act.set_id)) {
          // The same set twice in one lesson: the second becomes its own copy.
          warnings.push(`Activity ${n}: same "id" as an earlier activity — saved as a new copy.`)
          delete act.set_id
          delete act.keep_items
        } else {
          ids.add(act.set_id)
        }
      }
      activities.push(act)
    })
  }

  if (vocabularyAfter !== undefined && vocabularyAfter > 0 && activities.length > 0 && vocabularyAfter >= activities.length) {
    warnings.push(`"vocabulary_after": ${vocabularyAfter} is not before any activity, so the words won't appear on their own (the Vocabulary button still works).`)
  }

  if (errors.length) return { ok: false, errors, warnings }
  return {
    ok: true,
    plan: {
      title, description, language, level,
      ...(mapCodes ? { map_codes: mapCodes } : {}),
      ...(vocabulary ? { vocabulary } : {}),
      ...(vocabularyAfter !== undefined ? { vocabulary_after: vocabularyAfter } : {}),
      ...(studentPitch !== undefined ? { student_pitch: studentPitch } : {}),
      activities,
    },
    warnings,
  }
}

export type SetEditResult =
  /** items / description undefined = keep the current ones */
  | { ok: true; title: string; items?: PlanItem[]; description?: string; swipe_labels?: SwipeLabels; warnings: string[] }
  | { ok: false; errors: ImportError[]; warnings: string[] }

/** Swipe Battle labels (082: content_sets.swipe_left_label / swipe_right_label). */
export interface SwipeLabels { left: string; right: string }

/**
 * "swipe_labels": { "left": "Myth", "right": "Fact" } — Swipe Battle only,
 * each ≤ 40 characters; "" = back to the default (Wrong / Correct).
 * Returns the labels, or an error message.
 */
export function readSwipeLabels(input: unknown, mechanic: string): SwipeLabels | string {
  if (parseCatalogMechanicId(mechanic).mechanicId !== 'swipe_battle') return '"swipe_labels" is only for Swipe Battle.'
  if (!isObj(input)) return '"swipe_labels" must be an object: { "left": "…", "right": "…" }.'
  const out: SwipeLabels = { left: '', right: '' }
  for (const side of ['left', 'right'] as const) {
    const v = input[side]
    if (v === undefined || v === null) continue
    if (typeof v !== 'string') return `"swipe_labels.${side}" must be text.`
    out[side] = v.replace(/\s+/g, ' ').trim()
    if (out[side].length > SWIPE_LABEL_MAX) return `"swipe_labels.${side}" must be ${SWIPE_LABEL_MAX} characters or less.`
  }
  return out
}

/**
 * Validate an edit of one existing activity (PUT /api/sets/<id>): the same
 * rules as an activity in a lesson import, for the set's own mechanic.
 * Body: { title?, items } or { title?, lines, separator?, correct? };
 * "mechanic" may be given but must match. Title left out = kept.
 * "description" (102): the set's own text — shared useful phrases (Speed
 * Debate, Debate Roulette, Elevator Pitch), the scenario (Roleplay Quest,
 * Hidden Role, Mission Briefing, Drama Event), questions (Jigsaw)…; left out
 * = kept, "" = cleared. With only title / description, the items are kept.
 */
export function validateSetEdit(
  input: unknown,
  opts: { mechanics: ImportOptions['mechanics']; mechanic: string; currentTitle: string },
): SetEditResult {
  const errors: ImportError[] = []
  const warnings: string[] = []
  if (!isObj(input)) return { ok: false, errors: [{ message: 'The body must be a JSON object.' }], warnings }
  if (opts.mechanic === 'lesson_board') {
    return { ok: false, errors: [{ message: 'A Lesson Board has no content to edit.' }], warnings }
  }
  const given = str(input.mechanic)
  if (given && parseCatalogMechanicId(given).mechanicId !== parseCatalogMechanicId(opts.mechanic).mechanicId) {
    return { ok: false, errors: [{ message: `"mechanic" is ${opts.mechanic} for this activity and can't be changed.` }], warnings }
  }
  let description: string | undefined
  if (input.description !== undefined) {
    if (input.description !== null && typeof input.description !== 'string') {
      return { ok: false, errors: [{ message: '"description" must be text.' }], warnings }
    }
    description = (input.description ?? '').replace(/\r\n?/g, '\n').trim()
    if (description.length > IMPORT_LIMITS.setDescription) {
      return { ok: false, errors: [{ message: `"description" must be ${IMPORT_LIMITS.setDescription} characters or less.` }], warnings }
    }
  }
  let swipeLabels: SwipeLabels | undefined
  if (input.swipe_labels !== undefined) {
    const read = readSwipeLabels(input.swipe_labels, opts.mechanic)
    if (typeof read === 'string') return { ok: false, errors: [{ message: read }], warnings }
    swipeLabels = read
  }
  const labelsPart = swipeLabels ? { swipe_labels: swipeLabels } : {}
  if (input.items === undefined && input.lines === undefined) {
    if (description === undefined && input.title === undefined && !swipeLabels) {
      return { ok: false, errors: [{ message: 'Nothing to change: send "items" (or "lines"), "title", "description" or "swipe_labels".' }], warnings }
    }
    const title = input.title === undefined ? opts.currentTitle : str(input.title)
    if (!title) return { ok: false, errors: [{ message: '"title" is required.' }], warnings }
    if (title.length > IMPORT_LIMITS.activityTitle) {
      return { ok: false, errors: [{ message: `"title" must be ${IMPORT_LIMITS.activityTitle} characters or less.` }], warnings }
    }
    return { ok: true, title, ...(description !== undefined ? { description } : {}), ...labelsPart, warnings }
  }
  const raw = {
    mechanic: opts.mechanic,
    title: input.title === undefined ? opts.currentTitle : input.title,
    ...(input.items !== undefined ? { items: input.items } : {}),
    ...(input.lines !== undefined ? { lines: input.lines } : {}),
    ...(input.separator !== undefined ? { separator: input.separator } : {}),
    ...(input.correct !== undefined ? { correct: input.correct } : {}),
  }
  const act = validateActivity(raw, 1, { mechanics: opts.mechanics, canSetMapCodes: false, knownMapCodes: [] }, errors, warnings)
  if (!act || errors.length) return { ok: false, errors: errors.map(({ activity: _a, ...e }) => e), warnings: warnings.map(w => w.replace(/^Activity 1: /, '')) }
  if (act.mechanic_id === CONTENT_BLOCK_ID && act.items.length !== 1) {
    return { ok: false, errors: [{ message: 'A Reading / Video activity has exactly one item.' }], warnings }
  }
  return {
    ok: true, title: act.title, items: act.items, ...(description !== undefined ? { description } : {}), ...labelsPart,
    warnings: warnings.map(w => w.replace(/^Activity 1: /, '')),
  }
}

function validateActivity(
  raw: unknown,
  n: number,
  opts: ImportOptions,
  errors: ImportError[],
  warnings: string[],
): PlanActivity | null {
  if (!isObj(raw)) {
    errors.push({ activity: n, message: 'Each activity must be an object.' })
    return null
  }
  const before = errors.length
  const err = (message: string, at: Partial<ImportError> = {}) => errors.push({ activity: n, ...at, message })
  const warn = (message: string) => warnings.push(`Activity ${n}: ${message}`)

  const catalogId = str(raw.mechanic)
  const { mechanicId, displayType } = parseCatalogMechanicId(catalogId)
  const def = opts.mechanics[mechanicId]
  if (!catalogId) { err('"mechanic" is required.'); return null }
  if (!def) { err(`Unknown mechanic "${catalogId}".`); return null }

  let setId: string | undefined
  if (raw.id !== undefined && raw.id !== null && raw.id !== '') {
    if (!opts.allowIds) err('"id" is only for editing an existing lesson (PUT /api/lessons/<id>).')
    else if (typeof raw.id !== 'string' || !UUID_RE.test(raw.id)) err('"id" must be the activity id from the exported lesson.')
    else setId = raw.id.toLowerCase()
  }

  const title = str(raw.title)
  if (!title) err('"title" is required.')
  else if (title.length > IMPORT_LIMITS.activityTitle) err(`"title" must be ${IMPORT_LIMITS.activityTitle} characters or less.`)

  const modes = allowedModes(mechanicId)
  let mode = defaultMode(mechanicId)
  if (raw.mode !== undefined && raw.mode !== null && raw.mode !== '') {
    const m = str(raw.mode) as ActivityMode
    if (modes.includes(m)) mode = m
    else err(`"mode" for ${mechanicId} must be ${modes.map(x => `"${x}"`).join(' or ')}.`)
  }

  const hasLines = raw.lines !== undefined
  const hasItems = raw.items !== undefined
  if (hasLines && hasItems) err('Use either "lines" or "items", not both.')

  let items: PlanItem[] = []
  const bulk = def.bulkImport?.enabled ? def.bulkImport : undefined

  if (mechanicId === CONTENT_BLOCK_ID) {
    if (hasLines) err('Reading / Video takes "items", not "lines".')
    const t = displayType ?? 'reading'
    if (!hasItems) err('"items" is required (usually one reading or video).')
    else items = checkItems(raw.items, mechanicId, def, err, warn, data => ({ ...emptyContentBlockItem(t), ...data }))
  } else if (mechanicId === 'lesson_board') {
    if (hasLines || hasItems) err('lesson_board takes no content — leave out "lines" and "items".')
  } else if (bulk && hasLines) {
    items = parseLines(raw.lines, raw.separator, raw.correct, bulk, def, err, mechanicId)
  } else if (bulk && !hasItems) {
    err('"lines" (or "items") is required.')
  } else if (hasLines) {
    err(`${mechanicId} has no line format — use "items".`)
  } else if (hasItems) {
    items = checkItems(raw.items, mechanicId, def, err, warn, data => data)
  } else {
    err('"items" is required.')
  }

  if (mechanicId === 'dialogue_path' && errors.length === before) {
    for (const problem of dialoguePathProblems(items.map(i => i.data))) err(problem)
  }
  if (mechanicId === 'case_study' && errors.length === before) {
    for (const problem of caseStudyProblems(items.map(i => i.data))) err(problem)
  }

  if (errors.length === before) {
    const biased = lengthBiasWarning(mechanicId, items.map(i => i.data))
    if (biased) warn(biased)
  }

  if (errors.length > before) return null
  return {
    ...(setId ? { set_id: setId } : {}),
    ...(setId && mechanicId === 'lesson_board' ? { keep_items: true } : {}),
    title, mechanic_id: mechanicId, mode, items,
  }
}

function checkItems(
  list: unknown,
  mechanicId: string,
  def: ImportMechanic,
  err: (message: string, at?: Partial<ImportError>) => void,
  warn: (message: string) => void,
  fill: (data: Record<string, unknown>) => Record<string, unknown>,
): PlanItem[] {
  if (!Array.isArray(list)) { err('"items" must be an array of objects.'); return [] }
  if (list.length > IMPORT_LIMITS.linesPerActivity) {
    err(`At most ${IMPORT_LIMITS.linesPerActivity} items per activity.`)
    return []
  }
  const out: PlanItem[] = []
  list.forEach((raw, i) => {
    if (!isObj(raw)) { err('Each item must be an object.', { item: i + 1 }); return }
    const tagged = takeItemTag(raw)
    const data = fill(tagged.data)
    if (!def.validateItem(data)) { err('Item does not match this mechanic\'s fields.', { item: i + 1 }); return }
    const check = extraItemCheck(mechanicId, data)
    if (check.error) { err(check.error, { item: i + 1 }); return }
    if (check.warning) warn(`Item ${i + 1}: ${check.warning}.`)
    out.push(withTag(data, tagged.item_code, tagged.cluster_code))
  })
  return out
}

function parseLines(
  rawLines: unknown,
  rawSeparator: unknown,
  rawCorrect: unknown,
  bulk: NonNullable<ImportMechanic['bulkImport']>,
  def: ImportMechanic,
  err: (message: string, at?: Partial<ImportError>) => void,
  mechanicId: string,
): PlanItem[] {
  let lines: string[]
  if (typeof rawLines === 'string') lines = rawLines.split('\n')
  else if (Array.isArray(rawLines) && rawLines.every(l => typeof l === 'string')) lines = rawLines as string[]
  else { err('"lines" must be a string or an array of strings.'); return [] }

  let separator: BulkSeparator = bulk.defaultSeparator
  if (rawSeparator !== undefined && rawSeparator !== null && rawSeparator !== '') {
    if ((SEPARATORS as string[]).includes(rawSeparator as string)) separator = rawSeparator as BulkSeparator
    else { err(`"separator" must be one of ${SEPARATORS.join(', ')}.`); return [] }
  }

  let correct: boolean | undefined
  if (rawCorrect !== undefined) {
    if (!bulk.correctToggle) err('"correct" is not used by this mechanic.')
    else if (typeof rawCorrect !== 'boolean') err('"correct" must be true or false.')
    else correct = rawCorrect
  }

  const filled = lines.filter(l => l.trim())
  if (filled.length === 0) { err('"lines" is empty.'); return [] }
  if (filled.length > IMPORT_LIMITS.linesPerActivity) {
    err(`At most ${IMPORT_LIMITS.linesPerActivity} lines per activity.`)
    return []
  }

  const out: PlanItem[] = []
  lines.forEach((line, i) => {
    if (!line.trim()) return
    const at = { line: i + 1 }
    if (line.length > IMPORT_LIMITS.lineChars) { err(`Line is longer than ${IMPORT_LIMITS.lineChars} characters.`, at); return }
    if (/\{@[^}]*\}/.test(line)) { err('{@…} skill tags are not supported yet.', at); return }
    // Same path as the bulk-import modal: parseBulkText (strips {A7 G3}),
    // then itemDefaults and the correct toggle.
    const parsed = parseBulkText(line, bulk.parseLine, separator).items[0]
    if (!parsed) { err('Could not read this line in the mechanic\'s format.', at); return }
    const merged: Record<string, unknown> = {
      ...bulk.itemDefaults,
      ...parsed,
      ...(bulk.correctToggle ? { [bulk.correctToggle.field]: correct ?? bulk.correctToggle.default } : {}),
    }
    const tagged = takeItemTag(merged)
    if (!def.validateItem(tagged.data)) { err('Line parsed, but the item is missing fields.', at); return }
    if (mechanicId === 'find_the_mistake') {
      const check = extraItemCheck(mechanicId, tagged.data)
      if (check.error) { err(check.error, at); return }
    }
    out.push(withTag(tagged.data, tagged.item_code, tagged.cluster_code))
  })
  return out
}

const isStrArr = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === 'string')

/** Checks the registry validators leave out, for "items". Errors block the
 *  import; warnings flag content that is empty but already exists in old lessons. */
export function extraItemCheck(mechanicId: string, d: Record<string, unknown>): { error?: string; warning?: string } {
  switch (mechanicId) {
    case 'multiple_choice': {
      const opts = d.options as unknown[]
      if (!isStrArr(opts) || opts.length < 2 || opts.length > 6) return { error: '"options" must be 2–6 strings.' }
      const ci = d.correctIndex as number
      if (!Number.isInteger(ci) || ci < 0 || ci >= opts.length) return { error: '"correctIndex" must point at one of the options (0-based).' }
      return {}
    }
    case 'word_bank': {
      const blanks = (String(d.text).match(/___/g) ?? []).length
      if (blanks !== (d.blanks as unknown[]).length) return { error: '"text" needs one ___ per entry in "blanks".' }
      if (!isStrArr(d.wordBank)) return { error: '"wordBank" must be an array of strings.' }
      return {}
    }
    case 'sorting':
      return str(d.name) && (d.blocks as unknown[]).length > 0 ? {} : { warning: 'a category has no name or no blocks' }
    case 'sequence':
      return str(d.text) ? {} : { warning: 'a step is empty' }
    case 'find_the_mistake': {
      const problem = findTheMistakeProblem(String(d.incorrect ?? ''), String(d.correct ?? ''))
      return problem ? { error: `Find the Mistake: ${problem}.` } : {}
    }
    case CONTENT_BLOCK_ID: {
      if (!['text', 'video', 'grammar_table', 'vocab_cards'].includes(d.type as string)) {
        return { error: '"type" must be "text" or "video" (or use content_block:reading / :video).' }
      }
      if (!isStrArr(d.discussionQuestions)) return { error: '"discussionQuestions" must be an array of strings.' }
      const cards = d.trueFalseCards
      if (!Array.isArray(cards) || !cards.every(c => isObj(c) && typeof c.statement === 'string' && typeof c.isTrue === 'boolean')) {
        return { error: '"trueFalseCards" must be [{ "statement": "…", "isTrue": true }].' }
      }
      if (d.type === 'text' && !str(d.text)) return { warning: 'the reading has no text' }
      if (d.type === 'video' && !str(d.videoUrl)) return { warning: 'the video has no "videoUrl"' }
      return {}
    }
    default:
      return {}
  }
}

function withTag(data: Record<string, unknown>, item_code: string | null, cluster_code: string | null): PlanItem {
  return {
    data,
    ...(item_code ? { item_code } : {}),
    ...(cluster_code ? { cluster_code } : {}),
  }
}

/** Short summary for dry runs and the upload button. */
export function summarizePlan(plan: ImportPlan) {
  return {
    title: plan.title,
    level: plan.level,
    map_codes: plan.map_codes ?? null,
    /** Number of words; null = not given (an edit keeps them). */
    vocabulary: plan.vocabulary ? plan.vocabulary.length : null,
    /** null = not given (import: 1; edit: kept). */
    vocabulary_after: plan.vocabulary_after ?? null,
    /** null = not given (an edit keeps it). */
    student_pitch: plan.student_pitch ?? null,
    activities: plan.activities.map(a => ({
      ...(a.set_id ? { id: a.set_id } : {}),
      title: a.title, mechanic: a.mechanic_id, mode: a.mode, items: a.items.length,
    })),
  }
}
