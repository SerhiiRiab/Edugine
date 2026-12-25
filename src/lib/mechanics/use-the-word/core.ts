import type { UseTheWordItem } from './types'

export const USE_THE_WORD_WORD_MAX = 300
export const USE_THE_WORD_TASK_MAX = 500

export function isUseTheWordItem(data: unknown): data is UseTheWordItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return typeof d.word === 'string' && d.word.trim().length > 0 && d.word.length <= USE_THE_WORD_WORD_MAX
    && typeof d.task === 'string' && d.task.trim().length > 0 && d.task.length <= USE_THE_WORD_TASK_MAX
}

/** "word | task" — the first separator splits, the task may contain more. */
export function parseUseTheWordLine(line: string, sep = '|'): UseTheWordItem | null {
  const i = line.indexOf(sep)
  if (i === -1) return null
  const word = line.slice(0, i).trim()
  const task = line.slice(i + sep.length).trim()
  return word && task ? { word, task } : null
}

/** A Word Cards item ({ front, back }) as a Use the Word item. */
export function fromWordCard(d: { front?: unknown; back?: unknown }): UseTheWordItem {
  return { word: String(d.front ?? '').trim(), task: String(d.back ?? '').trim() }
}
