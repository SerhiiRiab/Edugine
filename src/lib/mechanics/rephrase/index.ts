import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { RephraseConfig, RephraseItem, RephraseState } from './types'
import { parseRephraseLine, validateRephraseItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<RephraseItem>> = () => null

export const rephraseDefinition: MechanicDefinition<RephraseConfig, RephraseItem, RephraseState> = {
  id: 'rephrase',
  name: 'Rephrase',
  description: "Key word transformation: students complete the second sentence so it means the same as the first, using the key word.",
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render RephrasePlayerPanel (player-view.tsx) and
  // RephraseHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateRephraseItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'original', label: 'First sentence', required: true },
      { key: 'keyword', label: 'KEY word', required: true },
      { key: 'sentence', label: 'Second sentence with ___', required: true },
      { key: 'answer', label: 'Answer', required: true },
    ],
    placeholder: "I haven't seen him for years. | LAST | The ___ him was years ago. | last time I saw\nIt isn't necessary to bring food. | HAVE | You ___ food. | don't have to bring/do not have to bring",
    description: "the first sentence | the key word (one word, students must use it) | the second sentence with ___ for the gap | the words for the gap, with the key word (other accepted answers: separate with /).",
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseRephraseLine(line, sep) as Record<string, unknown> | null,
  },
}
