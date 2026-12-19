import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { CorrectTheMistakeItem } from '@/lib/mechanics/correct-the-mistake/types'
import { correctTheMistakeDefinition } from '@/lib/mechanics/correct-the-mistake'

// Same data and editor as Correct the Mistake ("incorrect | correct"); the
// student only taps the wrong word, so for the map it counts as recognition
// (В), not production. The words that differ from the (first) correct
// sentence are the ones that count: any of them is a right answer ("am taking"
// → "take": "am" or "taking"). A missing word has none, so the import and the
// editor refuse it (findTheMistakeProblem in grading.ts).

const EditorStub: ComponentType<ContentEditorProps<CorrectTheMistakeItem>> = () => null

export const findTheMistakeDefinition: MechanicDefinition<Record<string, never>, CorrectTheMistakeItem, Record<string, never>> = {
  id: 'find_the_mistake',
  name: 'Find the Mistake',
  description: 'Tap the word with the mistake.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render the PlayerPanel (player-view.tsx) and the host
  // panel in HostComponent.tsx (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: correctTheMistakeDefinition.validateItem,
  bulkImport: correctTheMistakeDefinition.bulkImport
    ? { ...correctTheMistakeDefinition.bulkImport, description: 'sentence with the mistake | corrected sentence — optional {ITEM CLUSTER} tag at the end' }
    : undefined,
}
