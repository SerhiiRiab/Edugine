// Students can guess by length when the right option is usually the longest
// (owner, 2026-12-29). `longestRightShare` counts, for one activity, the
// questions where the right option is the only longest one; the import and
// the editors warn when that happens in most of them. Pure, tested.

import type { MechanicId } from './types'

interface Question { options: string[]; right: number[] }

/** The option questions of one item, per mechanic (empty when it has none). */
export function optionQuestions(mechanic: MechanicId | string, data: unknown): Question[] {
  if (typeof data !== 'object' || data === null) return []
  const d = data as Record<string, unknown>
  const strs = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === 'string') ? v as string[] : null
  switch (mechanic) {
    case 'multiple_choice':
    case 'complete_chat':
    case 'listen_quiz':
    case 'listen_choose': {
      const options = strs(d.options)
      return options && typeof d.correctIndex === 'number' ? [{ options, right: [d.correctIndex] }] : []
    }
    case 'word_choice':
      return (Array.isArray(d.blanks) ? d.blanks : []).flatMap(b => {
        const options = strs((b as Record<string, unknown>)?.options)
        const ci = (b as Record<string, unknown>)?.correctIndex
        return options ? [{ options, right: [typeof ci === 'number' ? ci : 0] }] : []
      })
    case 'dialogue_path': {
      if (!Array.isArray(d.choices)) return []
      const choices = d.choices as Array<{ text?: unknown; quality?: unknown }>
      return [{ options: choices.map(c => String(c.text ?? '')), right: choices.flatMap((c, i) => (c.quality === 'best' ? [i] : [])) }]
    }
    default:
      return []
  }
}

/** True when a right option is longer than every other option. */
export function rightIsLongest(q: Question): boolean {
  const lens = q.options.map(o => o.trim().length)
  const max = Math.max(...lens)
  return lens.filter(l => l === max).length === 1 && q.right.some(i => lens[i] === max)
}

export const LENGTH_BIAS = { minQuestions: 3, share: 0.6 } as const

/** How many questions of an activity have the right option as the longest. */
export function longestRightShare(mechanic: MechanicId | string, datas: unknown[]): { longest: number; total: number } {
  const qs = datas.flatMap(d => optionQuestions(mechanic, d)).filter(q => q.options.length >= 2 && q.right.length > 0)
  return { longest: qs.filter(rightIsLongest).length, total: qs.length }
}

/** The warning to show, or null when lengths don't give the answer away. */
export function lengthBiasWarning(mechanic: MechanicId | string, datas: unknown[]): string | null {
  const { longest, total } = longestRightShare(mechanic, datas)
  if (total < LENGTH_BIAS.minQuestions || longest / total < LENGTH_BIAS.share) return null
  return `The right answer is the longest option in ${longest} of ${total} questions — students can guess it by length. Make some wrong options as long or longer.`
}
