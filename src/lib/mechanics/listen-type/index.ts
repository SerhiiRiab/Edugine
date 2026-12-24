import type { ComponentType } from 'react'
import type { MechanicDefinition, ContentEditorProps } from '@/lib/mechanics/types'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import type { ListenTypeConfig, ListenTypeItem, ListenTypeState } from './types'

function validateListenTypeItem(data: unknown): data is ListenTypeItem {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return typeof d.text === 'string' && d.text.trim() !== '' && d.text.length <= 300
    && (d.audio_url === undefined || d.audio_url === '' || isLessonAudioUrl(d.audio_url))
    && (d.tiles === undefined || typeof d.tiles === 'boolean')
    && (d.extras === undefined || (Array.isArray(d.extras) && d.extras.every(e => typeof e === 'string')))
    && (d.note === undefined || (typeof d.note === 'string' && d.note.length <= 200))
}

/** "phrase/alt | tiles: extra, words | note for the recording"; the tiles
 *  column may be left out: "phrase | note". */
export function parseListenTypeLine(line: string, sep = '|'): ListenTypeItem | null {
  const parts = line.split(sep).map(p => p.trim())
  const text = parts[0]
  if (!text) return null
  const item: ListenTypeItem = { text }
  let rest = parts.slice(1)
  const tilesCol = rest[0]?.match(/^tiles\b\s*:?\s*(.*)$/i)
  if (tilesCol) {
    item.tiles = true
    const extras = tilesCol[1].split(',').map(w => w.trim()).filter(Boolean)
    if (extras.length) item.extras = extras
    rest = rest.slice(1)
  }
  const note = rest.join(` ${sep} `).trim()
  if (note) item.note = note
  return item
}

const EditorStub: ComponentType<ContentEditorProps<ListenTypeItem>> = () => null

export const listenTypeDefinition: MechanicDefinition<ListenTypeConfig, ListenTypeItem, ListenTypeState> = {
  id: 'listen_type',
  name: 'Listen & Type',
  description: 'Students listen to a phrase and type it — or build it from word tiles.',
  skill_category: 'knowledge-check',
  skill_categories: ['knowledge-check'],

  // Live sessions render ListenTypePlayerPanel (player-view.tsx) and
  // ListenTypeHostPanel (session-host-view.tsx); these slots are unused.
  HostComponent: () => null,
  PlayerComponent: () => null,
  ContentEditor: EditorStub,

  defaultConfig: {},
  validateItem: validateListenTypeItem,

  bulkImport: {
    enabled: true,
    fields: [
      { key: 'text', label: 'Phrase', required: true },
      { key: 'tiles', label: 'Tiles', required: false },
      { key: 'note', label: 'Note for the recording', required: false },
    ],
    placeholder: "I've been waiting for ages.\nCould you tell me where the station is? | tiles: does, it | man, polite, normal speed",
    description: 'the phrase as heard (other accepted spellings: separate with /) | "tiles" to build it from word tiles, "tiles: extra, words" with extra tiles (optional) | note for the person recording: voice, tone (optional). Add the recordings in the editor or through the API.',
    defaultSeparator: 'pipe',
    parseLine: (line, sep) => parseListenTypeLine(line, sep) as Record<string, unknown> | null,
  },
}
