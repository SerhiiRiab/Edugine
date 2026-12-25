import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { ListenChooseConfig, ListenChooseItem, ListenChooseState } from './types'
import { isListenChooseItem, parseListenChooseLine } from './core'

const EditorStub: ComponentType<ContentEditorProps<ListenChooseItem>> = () => null

export const listenChooseDefinition: MechanicDefinition<ListenChooseConfig, ListenChooseItem, ListenChooseState> = {
  id: 'listen_choose',
  name: 'Listen & Choose',
  description: 'Students hear a short phrase and pick what they heard — or what it means, or the right reply.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render ListenQuizPlayerPanel / ListenQuizHostPanel (shared); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: isListenChooseItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'text', label: 'Phrase heard', required: true },
      { key: 'options', label: 'Other options', required: true },
    ],
    placeholder: "I'd like a coffee. | I like a coffee. | I liked a coffee.\nCould you give me a hand? | *Sure, what do you need? | Yes, here is my hand. | No, I can't hear you.",
    description: 'the phrase as heard | look-alike options (the phrase itself is the right one). Or mark the right option with * — then the phrase is only what students hear and the options are meanings or replies (2–6). Add the recordings in the editor or through the API.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseListenChooseLine(line, sep) as Record<string, unknown> | null,
  },
}
