import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { LabelItConfig, LabelItItem, LabelItState } from './types'
import { parseLabelItLine, validateLabelItItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<LabelItItem>> = () => null

export const labelItDefinition: MechanicDefinition<LabelItConfig, LabelItItem, LabelItState> = {
  id: 'label_it',
  name: 'Label It',
  description: 'One picture with numbered points: students name each point — pick the word from a bank or type it.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render LabelItPlayerPanel (player-view.tsx) and
  // LabelItHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateLabelItItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'text', label: 'Word', required: true },
      { key: 'x', label: 'Point (x, y in %)', required: true },
    ],
    placeholder: 'kettle | 32, 55 | extra: spoon, fork\nsink | 70, 60\nfridge/refrigerator | 88, 40',
    description: 'the word (other accepted answers: separate with /) | the point on the picture "x, y" in % from the top-left corner. Optional, any order: "new" — starts a new picture; "type" — students type the words of this picture; "extra: word, word" — extra words in the bank. The picture itself is uploaded in the editor; points can be moved there.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseLabelItLine(line, sep) as Record<string, unknown> | null,
  },
}
