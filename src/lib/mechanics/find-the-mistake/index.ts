import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { CorrectTheMistakeItem } from '@/lib/mechanics/correct-the-mistake/types'
import { correctTheMistakeDefinition } from '@/lib/mechanics/correct-the-mistake'
import { TestOnlyNotice } from '@/lib/mechanics/test-only'

// Same data and editor as Correct the Mistake ("incorrect | correct"); the
// student only taps the wrong word, so for the map it counts as recognition
// (В), not production. The words that differ from the (first) correct
// sentence are the ones that count.

const EditorStub: ComponentType<ContentEditorProps<CorrectTheMistakeItem>> = () => null

export const findTheMistakeDefinition: MechanicDefinition<Record<string, never>, CorrectTheMistakeItem, Record<string, never>> = {
  id: 'find_the_mistake',
  name: 'Find the Mistake',
  description: 'Tap the word with the mistake. Student tests only.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  HostComponent: TestOnlyNotice as any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PlayerComponent: TestOnlyNotice as any,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: correctTheMistakeDefinition.validateItem,
  bulkImport: correctTheMistakeDefinition.bulkImport
    ? { ...correctTheMistakeDefinition.bulkImport, description: 'sentence with the mistake | corrected sentence — optional {ITEM CLUSTER} tag at the end' }
    : undefined,
}
