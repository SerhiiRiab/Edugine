// Case Study rules, pure (tested in case-study.test.ts).

import type { CaseItem, CaseStage, CaseStudyItem, CaseStudyState } from './types'

export const CASE_LIMITS = {
  title: 80,
  situation: 1500,
  fact: 200,
  facts: 8,
  role: 300,
  task: 400,
  phrase: 120,
  phrases: 8,
  tip: 300,
  info: 200,
  infos: 6,
  minStages: 2,
  maxStages: 6,
  note: 600,
} as const

const str = (v: unknown, max: number, required = true): boolean =>
  typeof v === 'string' ? (!required || v.trim().length > 0) && v.length <= max : !required && v === undefined

const strList = (v: unknown, each: number, max: number): boolean =>
  v === undefined || (Array.isArray(v) && v.length <= max && v.every(x => str(x, each)))

export function validateCaseStudyItem(data: unknown): data is CaseStudyItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  if (d.kind === 'case') {
    return str(d.title, CASE_LIMITS.title) && str(d.situation, CASE_LIMITS.situation)
      && strList(d.facts, CASE_LIMITS.fact, CASE_LIMITS.facts) && str(d.role, CASE_LIMITS.role, false)
  }
  if (d.kind === 'stage') {
    return str(d.title, CASE_LIMITS.title) && str(d.task, CASE_LIMITS.task)
      && strList(d.phrases, CASE_LIMITS.phrase, CASE_LIMITS.phrases) && str(d.tip, CASE_LIMITS.tip, false)
      && strList(d.info, CASE_LIMITS.info, CASE_LIMITS.infos)
  }
  return false
}

export const isCase = (d: CaseStudyItem): d is CaseItem => d.kind === 'case'
export const isStage = (d: CaseStudyItem): d is CaseStage => d.kind === 'stage'

/** What is wrong with the activity as a whole (the import refuses it). */
export function caseStudyProblems(items: unknown[]): string[] {
  const valid = items.filter(validateCaseStudyItem)
  const problems: string[] = []
  const cases = valid.filter(isCase).length
  const stages = valid.filter(isStage).length
  if (cases !== 1) problems.push(`A case study needs exactly one case (line starting "case:"); it has ${cases}.`)
  else if (!isCase(valid[0])) problems.push('The case must come first, before the stages.')
  if (stages < CASE_LIMITS.minStages || stages > CASE_LIMITS.maxStages) {
    problems.push(`A case study needs ${CASE_LIMITS.minStages}–${CASE_LIMITS.maxStages} stages; it has ${stages}.`)
  }
  return problems
}

/** The case and its stages in order (from item data in position order). */
export function readCaseStudy(datas: unknown[]): { caseItem: CaseItem | null; stages: CaseStage[] } {
  const items = datas.filter(validateCaseStudyItem)
  return { caseItem: items.find(isCase) ?? null, stages: items.filter(isStage) }
}

// ── Live state ───────────────────────────────────────────────────────────────

export function initCaseState(): CaseStudyState {
  return { kind: 'case_study', open: 0, notes: {}, names: {}, spotlight: null, finished: false, timerEndsAt: null }
}

/** Stage timer: start for `seconds` from `now`, or stop with null. */
export function withTimer(s: CaseStudyState, seconds: number | null, now = Date.now()): CaseStudyState {
  if (s.finished) return s
  return { ...s, timerEndsAt: seconds && seconds > 0 ? now + seconds * 1000 : null }
}

/** Whole seconds left on the timer (0 when it ran out), or null with no timer. */
export function secondsLeft(s: Pick<CaseStudyState, 'timerEndsAt'>, now = Date.now()): number | null {
  if (!s.timerEndsAt) return null
  return Math.max(0, Math.ceil((s.timerEndsAt - now) / 1000))
}

/** Students present who have not written a note for a stage yet. */
export function silentOf(s: CaseStudyState, stage: number, participantIds: string[]): string[] {
  return participantIds.filter(pid => !noteOf(s, pid, stage).trim())
}

export function isCaseState(s: unknown): s is CaseStudyState {
  return typeof s === 'object' && s !== null && (s as { kind?: unknown }).kind === 'case_study'
}

/** Open the next stage (no further than the last one). */
export function openNextStage(s: CaseStudyState, stageCount: number): CaseStudyState {
  if (s.finished || s.open >= stageCount) return s
  return { ...s, open: s.open + 1, spotlight: null, timerEndsAt: null }
}

export function finishCase(s: CaseStudyState): CaseStudyState {
  return { ...s, finished: true, spotlight: null, timerEndsAt: null }
}

/** A student's note for an open stage; ignored for a locked stage or after the end. */
export function withNote(s: CaseStudyState, participantId: string, nickname: string, stage: number, text: string): CaseStudyState {
  if (s.finished || !Number.isInteger(stage) || stage < 0 || stage >= s.open || !participantId) return s
  const note = text.slice(0, CASE_LIMITS.note)
  const mine = { ...(s.notes[participantId] ?? {}) }
  if (note.trim()) mine[String(stage)] = note
  else delete mine[String(stage)]
  return {
    ...s,
    notes: { ...s.notes, [participantId]: mine },
    names: nickname ? { ...s.names, [participantId]: nickname } : s.names,
  }
}

export function noteOf(s: CaseStudyState, participantId: string, stage: number): string {
  return s.notes[participantId]?.[String(stage)] ?? ''
}

/** Students who wrote something for a stage, in the order given. */
export function writersOf(s: CaseStudyState, stage: number): string[] {
  return Object.keys(s.notes).filter(pid => noteOf(s, pid, stage).trim())
}

export function setSpotlight(s: CaseStudyState, participantId: string | null, stage: number): CaseStudyState {
  if (!participantId) return { ...s, spotlight: null }
  if (!noteOf(s, participantId, stage).trim()) return s
  return { ...s, spotlight: { participantId, stage } }
}

/** The spotlit note, if it still exists. */
export function spotlightNote(s: CaseStudyState): { name: string; stage: number; text: string } | null {
  if (!s.spotlight) return null
  const text = noteOf(s, s.spotlight.participantId, s.spotlight.stage)
  if (!text.trim()) return null
  return { name: s.names[s.spotlight.participantId] ?? 'A student', stage: s.spotlight.stage, text }
}

// ── Line format (bulk import) ────────────────────────────────────────────────
//
// Case:  case: Title | situation | fact: … | fact: … | role: You are …
// Stage: [stage:] Title | task | phrases: a; b; c | info: … | info: … | tip: for the teacher

const field = (part: string, name: string): string | null => {
  const m = part.match(new RegExp(`^${name}\\s*:\\s*(.*)$`, 'i'))
  return m ? m[1].trim() : null
}

export function parseCaseStudyLine(line: string, sep = '|'): CaseStudyItem | null {
  const raw = line.trim()
  if (!raw) return null
  const parts = raw.split(sep).map(p => p.trim())
  const head = field(parts[0], 'case')
  if (head !== null) {
    const facts: string[] = []
    let role: string | undefined
    for (const p of parts.slice(2)) {
      const f = field(p, 'fact'); if (f !== null) { if (f) facts.push(f); continue }
      const r = field(p, 'role'); if (r !== null) { role = r || undefined; continue }
      if (p) facts.push(p)
    }
    const item: CaseItem = { kind: 'case', title: head, situation: parts[1] ?? '' }
    if (facts.length) item.facts = facts
    if (role) item.role = role
    return validateCaseStudyItem(item) ? item : null
  }
  const title = field(parts[0], 'stage') ?? parts[0]
  let phrases: string[] | undefined
  let tip: string | undefined
  const info: string[] = []
  for (const p of parts.slice(2)) {
    const inf = field(p, 'info'); if (inf !== null) { if (inf) info.push(inf); continue }
    const ph = field(p, 'phrases'); if (ph !== null) { phrases = ph.split(';').map(x => x.trim()).filter(Boolean); continue }
    const t = field(p, 'tip'); if (t !== null) { tip = t || undefined; continue }
  }
  const item: CaseStage = { kind: 'stage', title, task: parts[1] ?? '' }
  if (phrases?.length) item.phrases = phrases
  if (info.length) item.info = info
  if (tip) item.tip = tip
  return validateCaseStudyItem(item) ? item : null
}

/** The line for an item (the editor's text and the export). */
export function caseStudyLine(d: CaseStudyItem): string {
  if (isCase(d)) {
    return [`case: ${d.title}`, d.situation, ...(d.facts ?? []).map(f => `fact: ${f}`), ...(d.role ? [`role: ${d.role}`] : [])].join(' | ')
  }
  return [d.title, d.task, ...(d.phrases?.length ? [`phrases: ${d.phrases.join('; ')}`] : []),
    ...(d.info ?? []).map(f => `info: ${f}`), ...(d.tip ? [`tip: ${d.tip}`] : [])].join(' | ')
}

/** What students may see of a stage (no teacher tip). */
export function studentStage(s: CaseStage): Omit<CaseStage, 'tip'> {
  const { tip: _tip, ...rest } = s
  void _tip
  return rest
}

/** The item as the live pages pass it on; `forStudents` drops the teacher tip. */
export function casePartOf(data: unknown, forStudents: boolean): CaseStudyItem | undefined {
  if (!validateCaseStudyItem(data)) return undefined
  return forStudents && isStage(data) ? { ...studentStage(data), kind: 'stage' } : data
}
