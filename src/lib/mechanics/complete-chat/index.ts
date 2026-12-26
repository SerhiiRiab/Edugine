import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { CompleteChatConfig, CompleteChatItem, CompleteChatState } from './types'
import { parseCompleteChatLine, validateCompleteChatItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<CompleteChatItem>> = () => null

export const completeChatDefinition: MechanicDefinition<CompleteChatConfig, CompleteChatItem, CompleteChatState> = {
  id: 'complete_chat',
  name: 'Complete the Chat',
  description: 'A short messenger chat: students give the next reply — pick it from options or write it.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render CompleteChatPlayerPanel (player-view.tsx) and
  // CompleteChatHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateCompleteChatItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'chat', label: 'Chat', required: true },
      { key: 'options', label: 'Replies (right one with *) or write: answer', required: true },
    ],
    placeholder: "Sam: Are you free tonight? / You: Yes, why? / Sam: Fancy a film? | *Sounds great! What time? | Yes, I fancy. | No, I'm not free.\nSam: Thanks for your help! | write: You're welcome!/No problem!",
    description: 'the chat: messages "Name: text" separated by " / " ("You:" = the student\'s own earlier messages) | the replies, the right one marked with * (2–6) — or "write: the reply" (other accepted replies: separate with /) for students to write it.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseCompleteChatLine(line, sep) as Record<string, unknown> | null,
  },
}
