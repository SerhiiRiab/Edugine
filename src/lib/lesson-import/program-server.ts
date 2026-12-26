import 'server-only'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Role } from '@/lib/auth/roles'
import {
  changesStructure,
  structureRows,
  validateProgramInput,
  type ProgramInput,
  type ProgramProblem,
  type ProgramRow,
} from './program-core'

// Programs over the API (admin key): list, create, export, edit — the key
// owner's own programs only, the same tables the editor writes (026, 069,
// 070). No RPC: the steps run in an order that is safe to repeat, so a PUT
// that failed half-way is fixed by sending it again.

type Owner = { id: string; role: Role }
type Result = { status: number; body: Record<string, unknown> }

const bad = (status: number, errors: ProgramProblem[]): Result => ({ status, body: { ok: false, errors } })
const notFound = () => bad(404, [{ path: '', message: 'Program not found in this account.' }])

function revalidate(programId?: string) {
  try {
    revalidatePath('/tutor/programs')
    if (programId) revalidatePath(`/tutor/programs/${programId}`)
  } catch {
    // Outside a request scope (tests): nothing to revalidate.
  }
}

/** Lessons of `ids` that the owner may put in a program: own, not homework. */
async function lessonProblems(owner: Owner, ids: string[]): Promise<ProgramProblem[]> {
  if (ids.length === 0) return []
  const { data, error } = await createAdminClient()
    .from('lessons')
    .select('id, owner_id, homework_for')
    .in('id', ids)
  if (error) return [{ path: 'lessons', message: `Could not read the lessons: ${error.message}` }]
  const byId = new Map((data ?? []).map(l => [String(l.id), l]))
  const problems: ProgramProblem[] = []
  for (const id of ids) {
    const l = byId.get(id)
    if (!l || l.owner_id !== owner.id) problems.push({ path: 'lessons', message: `Lesson ${id} is not in this account.` })
    else if (l.homework_for) problems.push({ path: 'lessons', message: `Lesson ${id} is a homework: homework goes with its lesson, not into a program.` })
  }
  return problems
}

async function ownProgram(owner: Owner, id: string) {
  const { data } = await createAdminClient()
    .from('programs')
    .select('id, tutor_id, title, description, visibility, updated_at')
    .eq('id', id)
    .maybeSingle()
  return data && data.tutor_id === owner.id ? data : null
}

export async function listPrograms(owner: Owner): Promise<Result> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('programs')
    .select('id, title, visibility, updated_at, program_modules(id), program_lessons(lesson_id)')
    .eq('tutor_id', owner.id)
    .order('updated_at', { ascending: false })
  if (error) return bad(500, [{ path: '', message: error.message }])
  return {
    status: 200,
    body: {
      ok: true,
      programs: (data ?? []).map(p => ({
        id: p.id,
        title: p.title,
        visibility: p.visibility,
        updated_at: p.updated_at,
        modules: (p.program_modules ?? []).length,
        lessons: (p.program_lessons ?? []).length,
      })),
    },
  }
}

export async function exportProgram(owner: Owner, id: string): Promise<Result> {
  const program = await ownProgram(owner, id)
  if (!program) return notFound()
  const admin = createAdminClient()
  const [{ data: modules }, { data: rows }] = await Promise.all([
    admin.from('program_modules').select('id, title, position').eq('program_id', id).order('position'),
    admin.from('program_lessons').select('lesson_id, module_id, order_index, lessons(title)').eq('program_id', id).order('order_index'),
  ])
  const lessonOut = (r: { lesson_id: string; lessons: unknown }) => {
    const l = (Array.isArray(r.lessons) ? r.lessons[0] : r.lessons) as { title?: string } | null
    return { id: r.lesson_id, title: l?.title ?? null }
  }
  const all = rows ?? []
  return {
    status: 200,
    body: {
      ok: true,
      program: {
        id: program.id,
        title: program.title,
        description: program.description,
        visibility: program.visibility,
        updated_at: program.updated_at,
        modules: (modules ?? []).map(m => ({
          id: m.id,
          title: m.title,
          lessons: all.filter(r => r.module_id === m.id).map(lessonOut),
        })),
        lessons: all.filter(r => r.module_id === null || !(modules ?? []).some(m => m.id === r.module_id)).map(lessonOut),
      },
    },
  }
}

/** Write the structure: modules (keep / add / delete), then lesson rows. */
async function writeStructure(programId: string, value: ProgramInput): Promise<string | null> {
  const admin = createAdminClient()
  const { data: currentRows, error: rowsErr } = await admin
    .from('program_lessons')
    .select('lesson_id, module_id, order_index')
    .eq('program_id', programId)
  if (rowsErr) return rowsErr.message

  const storedModuleIds: string[] = []
  if (value.modules) {
    const { data: existing, error } = await admin.from('program_modules').select('id').eq('program_id', programId)
    if (error) return error.message
    const keepIds = new Set(value.modules.map(m => m.id).filter(Boolean) as string[])
    for (const [i, m] of value.modules.entries()) {
      if (m.id) {
        const { error: upErr } = await admin.from('program_modules').update({ title: m.title, position: i }).eq('id', m.id).eq('program_id', programId)
        if (upErr) return upErr.message
        storedModuleIds.push(m.id)
      } else {
        const { data: created, error: insErr } = await admin
          .from('program_modules')
          .insert({ program_id: programId, title: m.title, position: i })
          .select('id')
          .single()
        if (insErr || !created) return insErr?.message ?? 'Could not create a module.'
        storedModuleIds.push(String(created.id))
      }
    }
    const drop = (existing ?? []).map(m => String(m.id)).filter(id => !keepIds.has(id))
    if (drop.length) {
      const { error: delErr } = await admin.from('program_modules').delete().in('id', drop)
      if (delErr) return delErr.message
    }
  }

  const rows = structureRows(value, i => storedModuleIds[i], (currentRows ?? []) as ProgramRow[])
  const keepLessons = new Set(rows.map(r => r.lesson_id))
  const remove = (currentRows ?? []).map(r => String(r.lesson_id)).filter(id => !keepLessons.has(id))
  if (remove.length) {
    const { error } = await admin.from('program_lessons').delete().eq('program_id', programId).in('lesson_id', remove)
    if (error) return error.message
  }
  if (rows.length) {
    const { error } = await admin
      .from('program_lessons')
      .upsert(rows.map(r => ({ program_id: programId, ...r })), { onConflict: 'program_id,lesson_id' })
    if (error) return error.message
  }
  return null
}

export async function createProgramFromJson(owner: Owner, body: unknown, dryRun: boolean): Promise<Result> {
  const check = validateProgramInput(body, { requireTitle: true })
  if (!check.ok) return bad(400, check.errors)
  if (check.moduleIds.length) return bad(400, [{ path: 'modules', message: 'A new program has no modules yet: leave out module ids.' }])
  const problems = await lessonProblems(owner, check.lessonIds)
  if (problems.length) return bad(400, problems)
  const summary = {
    modules: check.value.modules?.map(m => ({ title: m.title, lessons: m.lessons.length })) ?? [],
    lessons: check.lessonIds.length,
  }
  if (dryRun) return { status: 200, body: { ok: true, dry_run: true, summary } }

  const admin = createAdminClient()
  const { data: created, error } = await admin
    .from('programs')
    .insert({
      tutor_id: owner.id,
      title: check.value.title,
      description: check.value.description ?? null,
      visibility: check.value.visibility ?? 'private',
    })
    .select('id')
    .single()
  if (error || !created) return bad(500, [{ path: '', message: error?.message ?? 'Could not create the program.' }])
  const id = String(created.id)
  const failed = changesStructure(check.value) ? await writeStructure(id, check.value) : null
  revalidate(id)
  if (failed) {
    return bad(500, [{ path: '', message: `The program ${id} was created, but its lessons were not all saved: ${failed}. Send the structure again with PUT.` }])
  }
  return { status: 201, body: { ok: true, program_id: id, summary } }
}

export async function updateProgramFromJson(owner: Owner, id: string, body: unknown, dryRun: boolean): Promise<Result> {
  const program = await ownProgram(owner, id)
  if (!program) return notFound()
  const check = validateProgramInput(body, { requireTitle: false })
  if (!check.ok) return bad(400, check.errors)

  const problems = await lessonProblems(owner, check.lessonIds)
  if (check.moduleIds.length) {
    const { data: mods } = await createAdminClient().from('program_modules').select('id').eq('program_id', id)
    const own = new Set((mods ?? []).map(m => String(m.id)))
    for (const mid of check.moduleIds) {
      if (!own.has(mid)) problems.push({ path: 'modules', message: `Module ${mid} is not in this program.` })
    }
  }
  if (problems.length) return bad(400, problems)
  if (dryRun) return { status: 200, body: { ok: true, dry_run: true } }

  const patch: Record<string, unknown> = {}
  if (check.value.title !== undefined) patch.title = check.value.title
  if (check.value.description !== undefined) patch.description = check.value.description
  if (check.value.visibility !== undefined) patch.visibility = check.value.visibility
  const admin = createAdminClient()
  if (Object.keys(patch).length) {
    const { error } = await admin.from('programs').update(patch).eq('id', id)
    if (error) return bad(500, [{ path: '', message: error.message }])
  }
  const failed = changesStructure(check.value) ? await writeStructure(id, check.value) : null
  revalidate(id)
  if (failed) return bad(500, [{ path: '', message: `Not all of the structure was saved: ${failed}. Send the same PUT again.` }])
  return exportProgram(owner, id)
}
