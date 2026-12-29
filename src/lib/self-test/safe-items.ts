import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { readChat } from '@/lib/mechanics/complete-chat/core'
import { isEnding as isDialogueEnding } from '@/lib/mechanics/dialogue-path/core'
import { pointOf } from '@/lib/mechanics/label-it/core'
import { sourceText } from '@/lib/mechanics/translate-it/core'
import { isLessonImageUrl } from '@/lib/lesson-images'
import { clipStarts } from '@/lib/mechanics/listen-quiz/core'
import { matchTarget } from '@/lib/mechanics/listen-match/core'
import { RECORDED_MECHANICS, SELF_TEST_CONTENT_MECHANICS, sentenceTiles, findTheMistakeWords } from './grading'

// What a self-paced test sends to the browser: the task, never its answer.
// Fill the Gap answers, Word Choice correctIndex, corrected sentences, True /
// False values and Speed Match pairings stay on the server, which grades
// every answer.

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
  /** Sentence Builder: shuffled tiles (the sentence's words plus extras). */
  tiles?: string[]
  /** Translate It: the sentence in the student's language (never the English). */
  source?: string
  /** Sentence Builder: optional line above the tiles. */
  prompt?: string
  /** Listen & Type: the recording (the phrase itself stays on the server). */
  audio_url?: string
  /** Find the Mistake: the words of the sentence, tapped by index. */
  words?: string[]
  /** Speed Match: the word on the left. */
  front?: string
  /** True / False: the statement. */
  statement?: string
  /** Listening Quiz: the question and its options, shuffled, each with its stored index. */
  question?: string
  choices?: Array<{ index: number; text: string }>
  /** Listening Quiz: the first question of its recording (it plays by itself only then). */
  clip_first?: boolean
  /** Listening Quiz / Listen & Choose: the picture of the recording. Label It: the picture. */
  image_url?: string
  /** Word Formation: the base word. Rephrase: the first sentence and the key word (the gapped one is `sentence`). */
  base?: string
  original?: string
  keyword?: string
  /** Complete the Chat: the chat (the reply itself stays on the server; `choices` when picking). */
  chat?: Array<{ name: string; text: string; me?: boolean }>
  /** Label It: every point of the picture, and which one this item asks (1-based). */
  points?: Array<{ x: number; y: number }>
  point?: number
  /** Label It (pick version): the picture's word bank, shuffled (which word is right stays on the server). */
  bank?: string[]
  /** Dialogue Path: what is happening before the line. */
  scene?: string
}

export interface SelfTestText {
  text: string
  markdown: boolean
}

export type SelfTestActivity =
  | {
      kind: 'items'
      mechanic_id: string
      items: SelfTestItem[]
      /** Speed Match: every meaning of the activity, shuffled, with its token. */
      meanings?: Array<{ token: string; text: string }>
    }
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

export function toSelfTestActivity(
  mechanicId: string,
  items: RawItem[],
  /** Speed Match token for an item (server only: lib/self-test/match-token.ts). */
  tokenFor: (itemId: string) => string,
): SelfTestActivity {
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

  if (mechanicId === 'speed_match') {
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: items.map(({ id, data }) => ({ id, front: String(data.front ?? '') })),
      meanings: shuffled(items.map(({ id, data }) => ({ token: tokenFor(id), text: String(data.back ?? '') }))),
    }
  }

  if (mechanicId === 'odd_one_out') {
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: items.map(({ id, data }) => ({ id, choices: shuffled(strings(data.options).map((text, index) => ({ index, text }))) })),
    }
  }

  if (mechanicId === 'word_formation' || mechanicId === 'rephrase') {
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: items.map(({ id, data }) => mechanicId === 'word_formation'
        ? { id, sentence: String(data.sentence ?? ''), base: String(data.base ?? '') }
        : { id, sentence: String(data.sentence ?? ''), original: String(data.original ?? ''), keyword: String(data.keyword ?? '') }),
    }
  }

  if (mechanicId === 'dialogue_path') {
    // Self-paced: the steps in order (no jumps, endings, reactions or tips —
    // a test shows no right or wrong). One step = one item; endings are left out.
    const steps = items.filter(i => !isDialogueEnding(i.data) && Array.isArray(i.data.choices))
    if (steps.length === 0) return { kind: 'skip', mechanic_id: mechanicId }
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: steps.map(({ id, data }) => ({
        id,
        chat: [{ name: String(data.speaker ?? ''), text: String(data.line ?? '') }],
        ...(typeof data.scene === 'string' && data.scene ? { scene: data.scene } : {}),
        ...(isLessonAudioUrl(data.audio_url) ? { audio_url: data.audio_url as string } : {}),
        choices: shuffled((data.choices as Array<{ text?: unknown }>).map((c, index) => ({ index, text: String(c?.text ?? '') }))),
      })),
    }
  }

  if (mechanicId === 'complete_chat') {
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: items.map(({ id, data }) => {
        const chat = readChat(data.chat)
        return Array.isArray(data.options)
          ? { id, chat, choices: shuffled(strings(data.options).map((text, index) => ({ index, text }))) }
          : { id, chat }
      }),
    }
  }

  if (mechanicId === 'label_it') {
    const datas = items.map(i => i.data)
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: items.map(({ id }, n) => {
        const at = pointOf(datas, n)
        if (!at) return { id }
        const pic = at.picture
        const points = pic.items.map(d => ({ x: Number(d.x), y: Number(d.y) }))
        return {
          id, points, point: at.number,
          ...(pic.image_url ? { image_url: pic.image_url } : {}),
          ...(pic.type ? {} : { bank: shuffled(pic.bank) }),
        }
      }),
    }
  }

  if (mechanicId === 'translate_it') {
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: items.map(({ id, data }) => {
        const source = sourceText(data.source)
        return data.tiles === false
          ? { id, source }
          : { id, source, tiles: shuffled([...sentenceTiles(String(data.text ?? '')), ...strings(data.extras)]) }
      }),
    }
  }

  if (mechanicId === 'listen_type') {
    // No recording, nothing to hear: the item is left out (the teacher reads
    // it aloud only in a live lesson).
    const playable = items.filter(i => isLessonAudioUrl(i.data.audio_url))
    if (playable.length === 0) return { kind: 'skip', mechanic_id: mechanicId }
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: playable.map(({ id, data }) => {
        const audio_url = data.audio_url as string
        return data.tiles === true
          ? { id, audio_url, tiles: shuffled([...sentenceTiles(String(data.text ?? '')), ...strings(data.extras)]) }
          : { id, audio_url }
      }),
    }
  }

  if (mechanicId === 'listen_match') {
    // Numbered recordings on the left, the words (with their tokens) on the right.
    const playable = items.filter(i => isLessonAudioUrl(i.data.audio_url))
    if (playable.length < 2) return { kind: 'skip', mechanic_id: mechanicId }
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: playable.map(({ id, data }, n) => ({ id, audio_url: data.audio_url as string, front: `Запис ${n + 1}` })),
      meanings: shuffled(playable.map(({ id, data }) => ({ token: tokenFor(id), text: matchTarget(data) }))),
    }
  }

  if (mechanicId === 'listen_quiz' || mechanicId === 'listen_choose') {
    // Questions of a recording carry its URL; no recording, nothing to hear.
    const starts = mechanicId === 'listen_quiz'
      ? clipStarts(items.map(i => ({ script: typeof i.data.script === 'string' ? i.data.script : undefined })))
      : items.map((_, n) => n)
    const imageOf = new Map(items.map((it, n) => [it.id, items[starts[n]].data.image_url]))
    const playable = items.filter(i => isLessonAudioUrl(i.data.audio_url))
    if (playable.length === 0) return { kind: 'skip', mechanic_id: mechanicId }
    return {
      kind: 'items',
      mechanic_id: mechanicId,
      items: playable.map(({ id, data }, n) => ({
        ...(isLessonImageUrl(imageOf.get(id)) ? { image_url: imageOf.get(id) as string } : {}),
        id,
        audio_url: data.audio_url as string,
        clip_first: n === 0 || playable[n - 1].data.audio_url !== data.audio_url,
        question: String(data.question ?? '') || (mechanicId === 'listen_choose' ? 'What did you hear?' : ''),
        choices: shuffled(strings(data.options).map((text, index) => ({ index, text }))),
      })),
    }
  }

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
        case 'sentence_builder': {
          const prompt = typeof data.prompt === 'string' && data.prompt.trim() ? data.prompt.trim() : undefined
          const tiles = shuffled([...sentenceTiles(String(data.sentence ?? '')), ...strings(data.extras)])
          return prompt ? { id, tiles, prompt } : { id, tiles }
        }
        case 'find_the_mistake':
          return { id, words: findTheMistakeWords(String(data.incorrect ?? '')) }
        case 'true_false':
          return { id, statement: String(data.statement ?? '') }
        default:
          return { id, incorrect: String(data.incorrect ?? '') }
      }
    }),
  }
}
