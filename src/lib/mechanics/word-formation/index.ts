import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { WordFormationConfig, WordFormationItem, WordFormationState } from './types'
import { parseWordFormationLine, validateWordFormationItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<WordFormationItem>> = () => null

export const wordFormationDefinition: MechanicDefinition<WordFormationConfig, WordFormationItem, WordFormationState> = {
  id: 'word_formation',
  name: 'Word Formation',
  description: "A sentence with a gap and a base word in capitals: students write the right form of the word.",
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render WordFormationPlayerPanel (player-view.tsx) and
  // WordFormationHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateWordFormationItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'sentence', label: 'Sentence with ___', required: true },
      { key: 'base', label: 'BASE word', required: true },
      { key: 'answer', label: 'Answer', required: true },
    ],
    placeholder: "She was very ___ in her new job. | SUCCESS | successful\nThe ___ of the bridge took two years. | CONSTRUCT | construction",
    description: "the sentence with ___ for the gap | the base word | the right form (other accepted forms: separate with /).",
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseWordFormationLine(line, sep) as Record<string, unknown> | null,
  },
}
