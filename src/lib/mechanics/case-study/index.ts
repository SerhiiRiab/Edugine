import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { CaseStudyConfig, CaseStudyItem, CaseStudyState } from './types'
import { parseCaseStudyLine, validateCaseStudyItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<CaseStudyItem>> = () => null

export const caseStudyDefinition: MechanicDefinition<CaseStudyConfig, CaseStudyItem, CaseStudyState> = {
  id: 'case_study',
  name: 'Case Study',
  description: 'A real work situation the class solves in stages: read the case, then the teacher opens each stage (problem, options, decision, presentation); students note their ideas with useful phrases.',
  skill_category: 'discussion-speaking',
  skill_categories: ['discussion-speaking'],

  // Live sessions render CaseStudyPlayerPanel (player-view.tsx) and
  // CaseStudyHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateCaseStudyItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'line', label: 'Case or stage', required: true },
    ],
    placeholder: "case: The Late Launch | Brightway promised its biggest client a new app by 1 June. Testing shows serious bugs and the team is three weeks behind. | fact: Client contract: €120,000 | fact: Penalty for delay: €2,000 a week | role: You are the project team.\nUnderstand the problem | What exactly went wrong? List two or three causes. | phrases: The main issue is…; It seems that…; One reason is… | tip: Push for causes, not blame.\nWeigh the options | Compare: launch on time with bugs, delay three weeks, or launch part of the app. | phrases: On the one hand…; The risk is…; It would cost…\nDecide | Choose one option and give two reasons. | phrases: We recommend…; The main reason is…\nPresent | Tell the client your decision in three sentences. | phrases: I'm afraid…; What we can offer is…",
    description: 'first line: case: Title | the situation | fact: … (any number) | role: You are … (optional). Then one line per stage (2–6): Title | the task | phrases: a; b; c (optional) | tip: for the teacher only (optional).',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseCaseStudyLine(line, sep) as Record<string, unknown> | null,
  },
}
