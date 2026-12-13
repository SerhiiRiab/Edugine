import { RECORDED_MECHANICS, SELF_TEST_CONTENT_MECHANICS } from './grading'

// What a self-paced test sends to the browser: the task, never its answer.
// Fill the Gap answers, Word Choice correctIndex and the corrected sentence
// of Correct the Mistake stay on the server, which grades every answer.

export interface SelfTestItem {
  id: string
  /** Fill the Gap / Word Choice: the sentence with ___ for each blank. */
  sentence?: string
  /**
   * Per blank. Fill the Gap: `options` only for a dropdown blank (the answer
   * sent back is the chosen text). Word Choice: `choices`, shuffled, each with
   * its stored index (the answer sent back is that index).
   */
  blanks?: Array<{ options?: string[]; choices?: Array<{ index: number; text: string }> }>
  /** Correct the Mistake: the sentence with the mistake. */
  incorrect?: string
}

export interface SelfTestText {
  text: string
  markdown: boolean
}

export type SelfTestActivity =
  | { kind: 'items'; mechanic_id: string; items: SelfTestItem[] }
  | { kind: 'content'; mechanic_id: string; texts: SelfTestText[] }
  /** Not playable alone (live-only mechanics): passed over. */
  | { kind: 'skip'; mechanic_id: string }

type RawItem = { id: string; data: Record<string, unknown> }

function shuffled<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

export function toSelfTestActivity(mechanicId: string, items: RawItem[]): SelfTestActivity {
  if (SELF_TEST_CONTENT_MECHANICS.has(mechanicId)) {
    const texts = items
      .map(i => ({
        text: typeof i.data.text === 'string' ? i.data.text : '',
        markdown: i.data.textFormat === 'markdown',
      }))
      .filter(t => t.text.trim() !== '')
    return { kind: 'content', mechanic_id: mechanicId, texts }
  }
  if (!RECORDED_MECHANICS.has(mechanicId)) return { kind: 'skip', mechanic_id: mechanicId }

  return {
    kind: 'items',
    mechanic_id: mechanicId,
    items: items.map(({ id, data }) => {
      const rawBlanks = Array.isArray(data.blanks) ? (data.blanks as Array<Record<string, unknown>>) : []
      switch (mechanicId) {
        case 'fill_the_gap':
          return {
            id,
            sentence: String(data.sentence ?? ''),
            // Dropdown blanks list the answer among the options: shuffle so
            // its position gives nothing away.
            blanks: rawBlanks.map(b => {
              const options = strings(b.options)
              return options.length > 0 ? { options: shuffled(options) } : {}
            }),
          }
        case 'word_choice':
          return {
            id,
            sentence: String(data.sentence ?? ''),
            blanks: rawBlanks.map(b => ({
              choices: shuffled(strings(b.options).map((text, index) => ({ index, text }))),
            })),
          }
        default:
          return { id, incorrect: String(data.incorrect ?? '') }
      }
    }),
  }
}
