import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { ListenQuizConfig, ListenQuizItem, ListenQuizState } from './types'
import { isListenQuizItem, parseListenQuizLine } from './core'

const EditorStub: ComponentType<ContentEditorProps<ListenQuizItem>> = () => null

export const listenQuizDefinition: MechanicDefinition<ListenQuizConfig, ListenQuizItem, ListenQuizState> = {
  id: 'listen_quiz',
  name: 'Listening Quiz',
  description: 'Students listen to a short dialogue or announcement and answer questions about it.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render ListenQuizPlayerPanel (player-view.tsx) and
  // ListenQuizHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: isListenQuizItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'question', label: 'Question', required: true },
      { key: 'options', label: 'Options (* = right)', required: true },
    ],
    placeholder: 'script: Assistant: Have you got the receipt? / Customer: No, I think I lost it. | What has the customer lost? | *the receipt | the bag | the card\nWhat will the shop give instead? | a refund | *store credit | a discount',
    description: 'question | options, the right one marked with * (2–6). A line that starts a new recording begins with "script: Name: line / Name: line" — what the recording says, for the voices and the teacher (never shown to students); the next lines are questions about the same recording. Add the recordings in the editor or through the API.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseListenQuizLine(line, sep) as Record<string, unknown> | null,
  },
}
