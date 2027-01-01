import type { DialogueChoice, DialogueEnding, DialoguePathItem, DialogueStep, EndingTone, ReplyQuality } from './types'

const str = (v: unknown, max: number) => typeof v === 'string' && v.trim() !== '' && v.length <= max
const opt = (v: unknown, max: number) => v === undefined || str(v, max)
const KEY = /^[a-z0-9][a-z0-9_-]{0,29}$/
const QUALITIES: ReplyQuality[] = ['best', 'ok', 'poor']
const TONES: EndingTone[] = ['good', 'ok', 'poor']

export const isEnding = (d: unknown): d is DialogueEnding =>
  typeof d === 'object' && d !== null && typeof (d as DialogueEnding).ending === 'string'

/** Validate one item (registry + import): a step with 2–4 replies (at least one best), or an ending. */
export function validateDialoguePathItem(data: unknown): data is DialoguePathItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  if (d.key !== undefined && !(typeof d.key === 'string' && KEY.test(d.key))) return false
  if (isEnding(d)) return TONES.includes(d.ending) && str(d.title, 80) && str(d.line, 400)
  if (!str(d.speaker, 40) || !str(d.line, 400) || !opt(d.scene, 300) || !opt(d.tip, 300) || !opt(d.audio_url, 500)) return false
  const c = d.choices
  if (!Array.isArray(c) || c.length < 2 || c.length > 4) return false
  const ok = c.every(x => {
    if (typeof x !== 'object' || x === null) return false
    const ch = x as Record<string, unknown>
    return str(ch.text, 200) && QUALITIES.includes(ch.quality as ReplyQuality) && opt(ch.reaction, 300) && opt(ch.audio_url, 500)
      && (ch.go === undefined || (typeof ch.go === 'string' && KEY.test(ch.go)))
  })
  return ok && c.some(x => (x as DialogueChoice).quality === 'best')
}

/** Problems with the whole path (editor + import warnings); empty = fine. */
export function dialoguePathProblems(items: unknown[]): string[] {
  const out: string[] = []
  if (!items.length) return out
  if (isEnding(items[0])) out.push('The first item must be a step, not an ending.')
  const keyAt = new Map<string, number>()
  items.forEach((d, i) => {
    const k = (d as { key?: string }).key
    if (!k) return
    if (keyAt.has(k)) out.push(`Item ${i + 1}: the key «${k}» is used twice.`)
    else keyAt.set(k, i)
  })
  items.forEach((d, i) => {
    if (isEnding(d) || typeof d !== 'object' || d === null) return
    for (const c of (d as DialogueStep).choices ?? []) {
      if (!c.go) continue
      const at = keyAt.get(c.go)
      if (at === undefined) out.push(`Item ${i + 1}: «→ ${c.go}» — no item has this key.`)
      else if (at <= i) out.push(`Item ${i + 1}: «→ ${c.go}» goes back; a path only goes forward.`)
    }
  })
  if (!items.some(d => !isEnding(d))) out.push('The path needs at least one step.')
  return out
}

// ── Playing a path ───────────────────────────────────────────────────────────

export const START_MOOD = 50
const MOOD_STEP: Record<ReplyQuality, number> = { best: 20, ok: 5, poor: -20 }

export function moodAfter(mood: number, q: ReplyQuality): number {
  return Math.max(0, Math.min(100, mood + MOOD_STEP[q]))
}

export function toneOfMood(mood: number): EndingTone {
  return mood >= 70 ? 'good' : mood >= 40 ? 'ok' : 'poor'
}

/** Where a reply leads: the item index of the next step, or of an ending
 *  (`go` to an ending), or null = the path ran out (the mood picks the ending). */
export function nextIndex(items: DialoguePathItem[], from: number, choice: DialogueChoice | undefined): number | null {
  if (choice?.go) {
    const at = items.findIndex((d, i) => i > from && d.key === choice.go)
    if (at > from) return at
  }
  for (let i = from + 1; i < items.length; i++) if (!isEnding(items[i])) return i
  return null
}

/** The ending for a mood: the first ending of that tone, else the nearest tone. */
export function endingForMood(items: DialoguePathItem[], mood: number): DialogueEnding | null {
  const endings = items.filter(isEnding)
  if (!endings.length) return null
  const want = toneOfMood(mood)
  const order: EndingTone[] = want === 'good' ? ['good', 'ok', 'poor'] : want === 'ok' ? ['ok', 'good', 'poor'] : ['poor', 'ok', 'good']
  for (const t of order) { const e = endings.find(x => x.ending === t); if (e) return e }
  return endings[0]
}

/** The best reply of a step (the first one marked best). */
/** How long the reaction stays on its own before the conversation goes on
 *  (the next line and replies appear by themselves — owner, 2027-01-01: no
 *  «Continue» between the reaction and the next line). Time to read it:
 *  1.2 s + 45 ms a character, at most 4 s; no reaction → 0.4 s. A recorded
 *  reaction goes on when the recording ends instead. */
export function reactionPauseMs(reaction: string | undefined): number {
  const t = (reaction ?? '').trim()
  if (!t) return 400
  return Math.min(4000, 1200 + 45 * t.length)
}

export const bestChoice = (s: DialogueStep): DialogueChoice | undefined => s.choices.find(c => c.quality === 'best')

/** Steps on the longest possible route: the counter's total ("Step 2 of ~5"). */
export function stepCount(items: DialoguePathItem[]): number {
  return items.filter(d => !isEnding(d)).length
}

/** True when some reply jumps (`go`): then the number of steps depends on the route. */
export function hasJumps(items: DialoguePathItem[]): boolean {
  return items.some(d => !isEnding(d) && d.choices.some(c => !!c.go))
}

/** «Step 3 of 6» — or «Step 3» when jumps make the length unknown. */
export function stepLabel(items: DialoguePathItem[], n: number): string {
  const total = stepCount(items)
  return hasJumps(items) || total < 1 ? `Step ${n}` : `Step ${Math.min(n, total)} of ${total}`
}

/** Who the student talks to and where: the first step's speaker and scene. */
export function pathIntro(items: DialoguePathItem[]): { speaker: string; scene: string | null } | null {
  const first = items.find((d): d is DialogueStep => !isEnding(d))
  return first ? { speaker: first.speaker, scene: first.scene ?? null } : null
}

export interface StepStats {
  index: number
  reached: number
  /** Share of best replies among those who answered (0–1), null if nobody did. */
  bestShare: number | null
}

/** For the host: how many reached each step and how many chose the best reply. */
export function stepStats(items: DialoguePathItem[], answers: Array<Array<{ index: number; quality: ReplyQuality }>>): StepStats[] {
  return items.flatMap((d, index) => {
    if (isEnding(d)) return []
    const here = answers.flatMap(a => a.filter(e => e.index === index))
    const best = here.filter(e => e.quality === 'best').length
    return [{ index, reached: here.length, bestShare: here.length ? best / here.length : null }]
  })
}

/** Steps worth discussing: at least 2 answered and fewer than half chose the best reply. */
export function stepsToDiscuss(stats: StepStats[]): number[] {
  return stats.filter(s => s.reached >= 2 && s.bestShare !== null && s.bestShare < 0.5).map(s => s.index)
}

// ── Line format (bulk import) ────────────────────────────────────────────────
//
// Step:   [#key] [scene: text |] Speaker: line | *best reply => reaction | ~ok reply => reaction -> key | poor reply | tip: why
// Ending: [#key] end good | Title | what happens
// Replies: * = best, ~ = ok, no mark = poor; "=> reaction" and "-> key" optional.

function parseChoice(part: string): DialogueChoice | null {
  let p = part.trim()
  let quality: ReplyQuality = 'poor'
  if (p.startsWith('*')) { quality = 'best'; p = p.slice(1) } else if (p.startsWith('~')) { quality = 'ok'; p = p.slice(1) }
  let go: string | undefined
  const goM = p.match(/\s*->\s*([a-z0-9][a-z0-9_-]*)\s*$/i)
  if (goM) { go = goM[1].toLowerCase(); p = p.slice(0, goM.index) }
  const [text, ...r] = p.split('=>')
  const reaction = r.join('=>').trim()
  const c: DialogueChoice = { text: text.trim(), quality, ...(reaction ? { reaction } : {}), ...(go ? { go } : {}) }
  return c.text ? c : null
}

export function parseDialoguePathLine(line: string, sep = '|'): DialoguePathItem | null {
  let rest = line.trim()
  let key: string | undefined
  const k = rest.match(/^#([a-z0-9][a-z0-9_-]*)\s+/i)
  if (k) { key = k[1].toLowerCase(); rest = rest.slice(k[0].length) }
  const parts = rest.split(sep).map(p => p.trim()).filter(Boolean)
  if (!parts.length) return null

  const end = parts[0].match(/^end\s+(good|ok|poor)$/i)
  if (end) {
    const item: DialogueEnding = { ...(key ? { key } : {}), ending: end[1].toLowerCase() as EndingTone, title: parts[1] ?? '', line: parts.slice(2).join(' ') }
    return validateDialoguePathItem(item) ? item : null
  }

  let scene: string | undefined
  if (/^scene\s*:/i.test(parts[0])) scene = parts.shift()!.replace(/^scene\s*:\s*/i, '')
  const head = parts.shift()?.match(/^([^:]{1,40}):\s*(.+)$/)
  if (!head) return null
  let tip: string | undefined
  const choices: DialogueChoice[] = []
  for (const p of parts) {
    if (/^tip\s*:/i.test(p)) { tip = p.replace(/^tip\s*:\s*/i, ''); continue }
    const c = parseChoice(p)
    if (c) choices.push(c)
  }
  const item: DialogueStep = {
    ...(key ? { key } : {}), ...(scene ? { scene } : {}),
    speaker: head[1].trim(), line: head[2].trim(), choices, ...(tip ? { tip } : {}),
  }
  return validateDialoguePathItem(item) ? item : null
}

/** An item back to its line (the editor edits lines). */
export function dialoguePathLine(d: DialoguePathItem): string {
  const key = d.key ? `#${d.key} ` : ''
  if (isEnding(d)) return `${key}end ${d.ending} | ${d.title} | ${d.line}`
  const mark: Record<ReplyQuality, string> = { best: '*', ok: '~', poor: '' }
  const choices = d.choices.map(c => `${mark[c.quality]}${c.text}${c.reaction ? ` => ${c.reaction}` : ''}${c.go ? ` -> ${c.go}` : ''}`)
  return [
    `${key}${d.scene ? `scene: ${d.scene} | ` : ''}${d.speaker}: ${d.line}`,
    ...choices,
    ...(d.tip ? [`tip: ${d.tip}`] : []),
  ].join(' | ')
}

/** Read stored items (anything malformed becomes null and is skipped by players). */
export function readDialoguePath(datas: unknown[]): DialoguePathItem[] {
  return datas.filter(validateDialoguePathItem)
}

/** For the live pages' item mapping: the item if it is a Dialogue Path step / ending. */
export function dialogueOf(data: unknown): DialoguePathItem | undefined {
  return validateDialoguePathItem(data) ? data : undefined
}

/** Keep recordings when an item is re-parsed from its line (the editor): the
 *  step's audio if the line is unchanged, a reply's if its reaction is. */
export function keepDialogueAudio(prev: DialoguePathItem | null | undefined, next: DialoguePathItem): DialoguePathItem {
  if (!prev || isEnding(prev) || isEnding(next)) return next
  const out: DialogueStep = { ...next, choices: next.choices.map(c => {
    const old = prev.choices.find(o => o.audio_url && o.reaction === c.reaction && c.reaction)
    return old ? { ...c, audio_url: old.audio_url } : c
  }) }
  if (prev.audio_url && prev.line === next.line && prev.speaker === next.speaker) out.audio_url = prev.audio_url
  return out
}

/** The best reply's index (grading); -1 if none. */
export function bestIndex(data: Record<string, unknown>): number {
  const c = Array.isArray(data.choices) ? (data.choices as DialogueChoice[]) : []
  return c.findIndex(x => x?.quality === 'best')
}
