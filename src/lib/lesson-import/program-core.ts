// Pure validation for the programs API (`/api/programs`, docs/lesson-import.md).
// A program is written declaratively: title, description, visibility and the
// whole structure — modules in order, each with its lessons in order, plus
// lessons in no module. On PUT every part left out is kept; `modules` /
// `lessons` given = the new structure (lessons not listed leave the program).

export const PROGRAM_LIMITS = {
  title: 200,
  description: 2000,
  moduleTitle: 120,
  modules: 60,
  lessons: 400,
} as const

export const PROGRAM_VISIBILITIES = ['private', 'unlisted', 'public'] as const
export type ProgramVisibility = (typeof PROGRAM_VISIBILITIES)[number]

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ProgramModuleInput {
  /** Existing module (kept, renamed, moved); absent = a new module. */
  id?: string
  title: string
  lessons: string[]
}

export interface ProgramInput {
  title?: string
  description?: string | null
  visibility?: ProgramVisibility
  /** Given = the program's modules become exactly these, in this order. */
  modules?: ProgramModuleInput[]
  /** Lessons in no module, in order. Given together with modules or alone. */
  lessons?: string[]
}

export interface ProgramProblem {
  path: string
  message: string
}

export type ProgramValidation =
  | { ok: true; value: ProgramInput; lessonIds: string[]; moduleIds: string[] }
  | { ok: false; errors: ProgramProblem[] }

function lessonList(raw: unknown, path: string, errors: ProgramProblem[]): string[] {
  if (!Array.isArray(raw)) {
    errors.push({ path, message: 'Must be a list of lesson ids.' })
    return []
  }
  const out: string[] = []
  raw.forEach((entry, i) => {
    // A lesson id, or `{ id }` as GET returns it (so an export can be sent back).
    const id = typeof entry === 'object' && entry !== null ? (entry as { id?: unknown }).id : entry
    if (typeof id !== 'string' || !UUID_RE.test(id.trim())) {
      errors.push({ path: `${path}[${i}]`, message: 'Not a lesson id (UUID).' })
    } else out.push(id.trim().toLowerCase())
  })
  return out
}

/**
 * Check a create (`requireTitle`) or edit body. Lesson ownership is checked by
 * the server; this only checks shape, limits and that no lesson is listed
 * twice (a lesson sits in a program once — the table's primary key).
 */
export function validateProgramInput(body: unknown, opts: { requireTitle: boolean }): ProgramValidation {
  const errors: ProgramProblem[] = []
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ path: '', message: 'The body must be a JSON object.' }] }
  }
  const b = body as Record<string, unknown>
  const value: ProgramInput = {}

  if (b.title !== undefined || opts.requireTitle) {
    const title = typeof b.title === 'string' ? b.title.trim() : ''
    if (!title) errors.push({ path: 'title', message: 'A title is required.' })
    else if (title.length > PROGRAM_LIMITS.title) errors.push({ path: 'title', message: `At most ${PROGRAM_LIMITS.title} characters.` })
    else value.title = title
  }

  if (b.description !== undefined) {
    if (b.description === null || b.description === '') value.description = null
    else if (typeof b.description !== 'string') errors.push({ path: 'description', message: 'Must be text.' })
    else if (b.description.trim().length > PROGRAM_LIMITS.description) {
      errors.push({ path: 'description', message: `At most ${PROGRAM_LIMITS.description} characters.` })
    } else value.description = b.description.trim() || null
  }

  if (b.visibility !== undefined) {
    if (!PROGRAM_VISIBILITIES.includes(b.visibility as ProgramVisibility)) {
      errors.push({ path: 'visibility', message: `One of: ${PROGRAM_VISIBILITIES.join(', ')}.` })
    } else value.visibility = b.visibility as ProgramVisibility
  }

  const lessonIds: string[] = []
  const moduleIds: string[] = []

  if (b.modules !== undefined) {
    if (!Array.isArray(b.modules)) {
      errors.push({ path: 'modules', message: 'Must be a list of modules.' })
    } else if (b.modules.length > PROGRAM_LIMITS.modules) {
      errors.push({ path: 'modules', message: `At most ${PROGRAM_LIMITS.modules} modules.` })
    } else {
      value.modules = []
      b.modules.forEach((m, i) => {
        const path = `modules[${i}]`
        if (typeof m !== 'object' || m === null || Array.isArray(m)) {
          errors.push({ path, message: 'A module is an object { title, lessons }.' })
          return
        }
        const mod = m as Record<string, unknown>
        const title = typeof mod.title === 'string' ? mod.title.trim() : ''
        if (!title) errors.push({ path: `${path}.title`, message: 'A module needs a title.' })
        else if (title.length > PROGRAM_LIMITS.moduleTitle) {
          errors.push({ path: `${path}.title`, message: `At most ${PROGRAM_LIMITS.moduleTitle} characters.` })
        }
        let id: string | undefined
        if (mod.id !== undefined && mod.id !== null) {
          if (typeof mod.id !== 'string' || !UUID_RE.test(mod.id)) errors.push({ path: `${path}.id`, message: 'Not a module id.' })
          else {
            id = mod.id.toLowerCase()
            if (moduleIds.includes(id)) errors.push({ path: `${path}.id`, message: 'This module is listed twice.' })
            moduleIds.push(id)
          }
        }
        const lessons = mod.lessons === undefined ? [] : lessonList(mod.lessons, `${path}.lessons`, errors)
        lessonIds.push(...lessons)
        value.modules!.push({ ...(id ? { id } : {}), title, lessons })
      })
    }
  }

  if (b.lessons !== undefined) {
    value.lessons = lessonList(b.lessons, 'lessons', errors)
    lessonIds.push(...value.lessons)
  }

  if (lessonIds.length > PROGRAM_LIMITS.lessons) {
    errors.push({ path: 'lessons', message: `At most ${PROGRAM_LIMITS.lessons} lessons in a program.` })
  }
  const seen = new Set<string>()
  for (const id of lessonIds) {
    if (seen.has(id)) errors.push({ path: 'lessons', message: `Lesson ${id} is listed twice: a lesson sits in a program once.` })
    seen.add(id)
  }

  if (errors.length) return { ok: false, errors }
  return { ok: true, value, lessonIds, moduleIds }
}

/** True when the body changes the structure (modules and / or ungrouped lessons). */
export function changesStructure(value: ProgramInput): boolean {
  return value.modules !== undefined || value.lessons !== undefined
}

export interface ProgramRow {
  lesson_id: string
  module_id: string | null
  order_index: number
}

/**
 * The program_lessons rows a structure means: each module's lessons in order
 * (order_index counts within its group, as the editor does), then the
 * ungrouped ones. `moduleIdFor(i)` = the stored id of modules[i].
 * Without `modules`, the current modules' lessons are kept (`keep`).
 */
export function structureRows(
  value: ProgramInput,
  moduleIdFor: (index: number) => string,
  keep: ProgramRow[],
): ProgramRow[] {
  const rows: ProgramRow[] = []
  if (value.modules) {
    value.modules.forEach((m, i) => {
      m.lessons.forEach((lesson_id, order_index) => rows.push({ lesson_id, module_id: moduleIdFor(i), order_index }))
    })
  } else {
    const ungroupedNow = new Set(value.lessons ?? [])
    rows.push(...keep.filter(r => r.module_id !== null && !ungroupedNow.has(r.lesson_id)))
  }
  if (value.lessons) {
    value.lessons.forEach((lesson_id, order_index) => rows.push({ lesson_id, module_id: null, order_index }))
  } else {
    const inModules = new Set(rows.map(r => r.lesson_id))
    rows.push(...keep.filter(r => r.module_id === null && !inModules.has(r.lesson_id)))
  }
  return rows
}
