import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { SentenceBuilderConfig, SentenceBuilderItem, SentenceBuilderState } from './types'
import { TestOnlyNotice } from '@/lib/mechanics/test-only'

function validateSentenceBuilderItem(data: unknown): data is SentenceBuilderItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return typeof d.sentence === 'string' && d.sentence.trim() !== ''
    && Array.isArray(d.extras) && d.extras.every(e => typeof e === 'string')
}

/** "sentence/alt | extra, words | prompt" */
export function parseSentenceBuilderLine(line: string, sep = '|'): SentenceBuilderItem | null {
  const parts = line.split(sep).map(p => p.trim())
  const sentence = parts[0]
  if (!sentence) return null
  const extras = (parts[1] ?? '').split(',').map(w => w.trim()).filter(Boolean)
  const prompt = parts.slice(2).join(` ${sep} `).trim()
  return prompt ? { sentence, extras, prompt } : { sentence, extras }
}

const EditorStub: ComponentType<ContentEditorProps<SentenceBuilderItem>> = () => null

export const sentenceBuilderDefinition: MechanicDefinition<SentenceBuilderConfig, SentenceBuilderItem, SentenceBuilderState> = {
  id: 'sentence_builder',
  name: 'Sentence Builder',
  description: 'Build the sentence from word tiles — some tiles are extra. Student tests only.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  HostComponent: TestOnlyNotice as any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PlayerComponent: TestOnlyNotice as any,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateSentenceBuilderItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'sentence', label: 'Correct sentence', required: true },
      { key: 'extras', label: 'Extra words', required: false },
      { key: 'prompt', label: 'Prompt', required: false },
    ],
    placeholder: 'He isn\'t old enough to drive.\nHe asked me where I lived. | did, live | He asked me: "Where do you live?"',
    description: 'correct sentence (several: separate with /) | extra words, comma-separated | prompt (optional) — optional {ITEM CLUSTER} tag at the end',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseSentenceBuilderLine(line, sep) as Record<string, unknown> | null,
  },
}
