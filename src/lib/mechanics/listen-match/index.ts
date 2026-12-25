import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { ListenMatchConfig, ListenMatchItem, ListenMatchState } from './types'
import { isListenMatchItem, parseListenMatchLine } from './core'

const EditorStub: ComponentType<ContentEditorProps<ListenMatchItem>> = () => null

export const listenMatchDefinition: MechanicDefinition<ListenMatchConfig, ListenMatchItem, ListenMatchState> = {
  id: 'listen_match',
  name: 'Listen & Match',
  description: 'Students play several short recordings and match each one with its word or phrase.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render ListenMatchPlayerPanel / ListenQuizHostPanel; these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: isListenMatchItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'text', label: 'Recording says', required: true },
      { key: 'match', label: 'Students match it with', required: false },
    ],
    placeholder: "fifteen\nfifty\nIt's quarter past three. | 3:15\nIt's half past two. | 2:30",
    description: 'what the recording says | what students match it with (optional; without it they match the same words). One line per recording, 3–8 per activity. Add the recordings in the editor or through the API.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseListenMatchLine(line, sep) as Record<string, unknown> | null,
  },
}
