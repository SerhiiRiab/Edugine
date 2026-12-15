// Whole-lesson import (POST /api/import/lesson and «Import lesson (JSON)»).
// Pure: JSON in → a validated plan (or every error, numbered) out. Nothing
// here touches the database; lib/lesson-import/server.ts writes the plan with
// import_lesson() (095) in one transaction. Format: docs/lesson-import.md.

import { parseBulkText, SEPARATOR_OPTIONS, type BulkSeparator } from '@/lib/utils/bulk-import-parser'
import { takeItemTag } from '@/lib/item-tags'
import { LESSON_TITLE_MAX, LESSON_DESCRIPTION_MAX } from '@/lib/lesson-limits'
import { normalizeMapCodes, MAX_MAP_CODES } from '@/lib/map/lesson-codes'
import { INDIVIDUAL_ONLY, SHARED_ONLY, VOTE_CAPABLE } from '@/lib/mechanics/activity-mode-capabilities'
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
} as const

export const LESSON_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type ActivityMode = 'individual' | 'shared' | 'vote'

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
  map_codes: string[]
  activities: PlanActivity[]
}

export type ImportResult =
  | { ok: true; plan: ImportPlan; warnings: string[] }
  | { ok: false; errors: ImportError[]; warnings: string[] }

/** Modes a mechanic can run in — same rules as the lesson editor. */
export function allowedModes(mechanicId: string): ActivityMode[] {
  if (SHARED_ONLY.has(mechanicId)) return ['shared']
  if (INDIVIDUAL_ONLY.has(mechanicId)) return ['individual']
  if (VOTE_CAPABLE.has(mechanicId)) return ['individual', 'vote']
  return ['individual', 'shared']
}

export function defaultMode(mechanicId: string): ActivityMode {
  return SHARED_ONLY.has(mechanicId) ? 'shared' : 'individual'
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const SEPARATORS = SEPARATOR_OPTIONS.map(o => o.value)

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

  let mapCodes: string[] = []
  if (input.map_codes !== undefined && input.map_codes !== null) {
    if (!Array.isArray(input.map_codes) || input.map_codes.some(c => typeof c !== 'string')) {
      errors.push({ message: '"map_codes" must be an array of strings like "G11" or "G11.3".' })
    } else if (input.map_codes.length > 0) {
      if (!opts.canSetMapCodes) {
        warnings.push('"map_codes" ignored: only an admin can set map codes.')
      } else {
        const { codes, unknown } = normalizeMapCodes(input.map_codes as string[], opts.knownMapCodes)
        if (unknown.length) errors.push({ message: `Unknown map code${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.` })
        if (input.map_codes.length > MAX_MAP_CODES) errors.push({ message: `At most ${MAX_MAP_CODES} map codes.` })
        mapCodes = codes
      }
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
    rawActs.forEach((raw, idx) => {
      const n = idx + 1
      const act = validateActivity(raw, n, opts, errors)
      if (!act) return
      if (act.mechanic_id === 'lesson_board' && ++boards > 1) {
        errors.push({ activity: n, message: 'A lesson can have only one lesson_board activity.' })
        return
      }
      activities.push(act)
    })
  }

  if (errors.length) return { ok: false, errors, warnings }
  return {
    ok: true,
    plan: { title, description, language, level, map_codes: mapCodes, activities },
    warnings,
  }
}

function validateActivity(
  raw: unknown,
  n: number,
  opts: ImportOptions,
  errors: ImportError[],
): PlanActivity | null {
  if (!isObj(raw)) {
    errors.push({ activity: n, message: 'Each activity must be an object.' })
    return null
  }
  const before = errors.length
  const err = (message: string, at: Partial<ImportError> = {}) => errors.push({ activity: n, ...at, message })

  const catalogId = str(raw.mechanic)
  const { mechanicId, displayType } = parseCatalogMechanicId(catalogId)
  const def = opts.mechanics[mechanicId]
  if (!catalogId) { err('"mechanic" is required.'); return null }
  if (!def) { err(`Unknown mechanic "${catalogId}".`); return null }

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
    else items = checkItems(raw.items, mechanicId, def, err, data => ({ ...emptyContentBlockItem(t), ...data }))
  } else if (bulk) {
    if (hasItems) err(`${mechanicId} takes "lines" (the bulk-import format), not "items".`)
    else if (!hasLines) err('"lines" is required.')
    else items = parseLines(raw.lines, raw.separator, raw.correct, bulk, def, err)
  } else if (mechanicId === 'lesson_board') {
    if (hasLines || hasItems) err('lesson_board takes no content — leave out "lines" and "items".')
  } else if (hasLines) {
    err(`${mechanicId} has no line format — use "items".`)
  } else if (hasItems) {
    items = checkItems(raw.items, mechanicId, def, err, data => data)
  } else {
    err('"items" is required.')
  }

  if (errors.length > before) return null
  return { title, mechanic_id: mechanicId, mode, items }
}

function checkItems(
  list: unknown,
  mechanicId: string,
  def: ImportMechanic,
  err: (message: string, at?: Partial<ImportError>) => void,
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
    const problem = def.validateItem(data) ? extraItemCheck(mechanicId, data) : 'Item does not match this mechanic\'s fields.'
    if (problem) { err(problem, { item: i + 1 }); return }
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
    out.push(withTag(tagged.data, tagged.item_code, tagged.cluster_code))
  })
  return out
}

const isStrArr = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === 'string')

/** Checks the registry validators leave out, for the "items" mechanics. */
export function extraItemCheck(mechanicId: string, d: Record<string, unknown>): string | null {
  switch (mechanicId) {
    case 'multiple_choice': {
      const opts = d.options as unknown[]
      if (!isStrArr(opts) || opts.length < 2 || opts.length > 6) return '"options" must be 2–6 strings.'
      const ci = d.correctIndex as number
      if (!Number.isInteger(ci) || ci < 0 || ci >= opts.length) return '"correctIndex" must point at one of the options (0-based).'
      return null
    }
    case 'word_bank': {
      const blanks = (String(d.text).match(/___/g) ?? []).length
      if (blanks === 0 || blanks !== (d.blanks as unknown[]).length) return '"text" needs one ___ per entry in "blanks".'
      if (!isStrArr(d.wordBank)) return '"wordBank" must be an array of strings.'
      return null
    }
    case 'sorting':
      return str(d.name) && (d.blocks as unknown[]).length > 0 ? null : 'A category needs a "name" and at least one block.'
    case 'sequence':
      return str(d.text) ? null : '"text" is empty.'
    case CONTENT_BLOCK_ID: {
      if (d.type !== 'text' && d.type !== 'video') return '"type" must be "text" or "video" (or use content_block:reading / :video).'
      if (!isStrArr(d.discussionQuestions)) return '"discussionQuestions" must be an array of strings.'
      const cards = d.trueFalseCards
      if (!Array.isArray(cards) || !cards.every(c => isObj(c) && typeof c.statement === 'string' && typeof c.isTrue === 'boolean')) {
        return '"trueFalseCards" must be [{ "statement": "…", "isTrue": true }].'
      }
      if (d.type === 'text' && !str(d.text)) return 'A reading needs "text".'
      if (d.type === 'video' && !str(d.videoUrl)) return 'A video needs "videoUrl".'
      return null
    }
    default:
      return null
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
    map_codes: plan.map_codes,
    activities: plan.activities.map(a => ({ title: a.title, mechanic: a.mechanic_id, mode: a.mode, items: a.items.length })),
  }
}
