import type { MechanicDefinition } from '@/lib/mechanics/types'
import type { UseTheWordConfig, UseTheWordItem, UseTheWordState } from './types'
import { isUseTheWordItem, parseUseTheWordLine } from './core'

const Nothing = () => null

export const useTheWordDefinition: MechanicDefinition<UseTheWordConfig, UseTheWordItem, UseTheWordState> = {
  id: 'use_the_word',
  name: 'Use the Word',
  description: 'A word or phrase with a speaking task: students answer aloud using it, then move on. No scoring.',
  skill_category: 'discussion-speaking',
  skill_categories: ['discussion-speaking'],
  HostComponent: Nothing,
  PlayerComponent: Nothing,
  ContentEditor: Nothing,
  defaultConfig: {},
  validateItem: isUseTheWordItem,
  bulkImport: {
    enabled: true,
    fields: [
      { key: 'word', label: 'Word or phrase', required: true },
      { key: 'task', label: 'Task', required: true },
    ],
    placeholder: 'these days | Tell your partner about something you\'re doing these days that you don\'t usually do.\nmilk | Ask your partner a question about milk with "How much" or "How many".',
    description: 'One card per line: word or phrase | what students do with it (answer aloud).',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseUseTheWordLine(line, sep) as Record<string, unknown> | null,
  },
}
