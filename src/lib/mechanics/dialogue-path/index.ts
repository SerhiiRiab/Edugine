import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import type { DialoguePathConfig, DialoguePathItem, DialoguePathState } from './types'
import { parseDialoguePathLine, validateDialoguePathItem } from './core'

const EditorStub: ComponentType<ContentEditorProps<DialoguePathItem>> = () => null

export const dialoguePathDefinition: MechanicDefinition<DialoguePathConfig, DialoguePathItem, DialoguePathState> = {
  id: 'dialogue_path',
  name: 'Dialogue Path',
  description: 'A conversation the student steers: pick a reply at each step, see the reaction; the replies change the route and the ending.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render DialoguePathPlayerPanel (player-view.tsx) and
  // DialoguePathHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateDialoguePathItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'line', label: 'Step or ending', required: true },
    ],
    placeholder: "scene: You arrive at the hotel late at night. | Receptionist: Good evening! How can I help? | *Hi, I have a booking under Kim. => Of course, one moment. | ~Room. Kim. => Er… do you have a booking? | Give me my key. => Excuse me? -> angry | tip: Greet them and give your name.\nReceptionist: Here's your key. Room 12. | *Thank you! Is breakfast included? => Yes, from 7 to 10. | ~OK. => Good night.\nend good | Welcome! | You get your room and breakfast info.\nend ok | Checked in | You get the key, nothing more.\n#angry end poor | A bad start | The receptionist calls the manager.",
    description: 'one line per step: [scene: what happens |] Speaker: what they say | replies (2–4): *best, ~ok, unmarked = poor; "=> reaction" and "-> key" (jump to a later line with #key) optional | tip: why the best reply works (optional). Endings: [#key] end good / ok / poor | title | what happens. Without a jump, the mood picks the ending.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseDialoguePathLine(line, sep) as Record<string, unknown> | null,
  },
}
