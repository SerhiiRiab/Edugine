import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { TranslateItConfig, TranslateItItem, TranslateItState } from './types'
import { parseTranslateItLine, validateTranslateItItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<TranslateItItem>> = () => null

export const translateItDefinition: MechanicDefinition<TranslateItConfig, TranslateItItem, TranslateItState> = {
  id: 'translate_it',
  name: 'Translate It',
  description: "Students see a sentence in their own language and build it in English from word tiles — or type it.",
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render TranslateItPlayerPanel (player-view.tsx) and
  // TranslateItHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateTranslateItItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'source', label: 'Sentence to translate', required: true },
      { key: 'text', label: 'English', required: true },
      { key: 'extras', label: 'Extra tiles', required: false },
      { key: 'note', label: 'Note', required: false },
    ],
    placeholder: "Я чекаю вже годину. | I've been waiting for an hour./I have been waiting for an hour.\nДе вокзал? | Where is the station? | extra: does, it",
    description: 'the sentence in the students\' language | the English sentence (other accepted versions: separate with /) | "extra: word, word" — extra tiles (optional) | "type" to type instead of tiles (optional) | note for the teacher (optional).',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseTranslateItLine(line, sep) as Record<string, unknown> | null,
  },
}
