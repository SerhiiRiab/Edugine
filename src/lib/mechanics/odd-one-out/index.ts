import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { OddOneOutConfig, OddOneOutItem, OddOneOutState } from './types'
import { parseOddOneOutLine, validateOddOneOutItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<OddOneOutItem>> = () => null

export const oddOneOutDefinition: MechanicDefinition<OddOneOutConfig, OddOneOutItem, OddOneOutState> = {
  id: 'odd_one_out',
  name: 'Odd One Out',
  description: "3–6 words: students find the one that doesn't belong — then say why.",
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render OddOneOutPlayerPanel (player-view.tsx) and
  // OddOneOutHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateOddOneOutItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'options', label: 'Words (odd one with *)', required: true },
      { key: 'explanation', label: 'why: explanation', required: false },
    ],
    placeholder: "apple | banana | *carrot | cherry | why: carrot is a vegetable\nmake | *do | take | have | why: we say do homework, not make",
    description: '3–6 words, the odd one marked with * | "why: …" — shown after the answer (optional).',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseOddOneOutLine(line, sep) as Record<string, unknown> | null,
  },
}
