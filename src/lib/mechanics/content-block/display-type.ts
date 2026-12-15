// Reading / Video: two display types of the one `content_block` mechanic.
// The DB keeps a single mechanic (same id, scoring and stored fields); the
// type is derived from the item's `data.type`, never from a stale `videoUrl`
// (switching type in the old editor kept both fields).
// UI-only catalog ids — 'content_block:reading' / 'content_block:video' —
// name the two cards in the picker, Discover and favourites. They never reach
// content_sets.mechanic_id: parseCatalogMechanicId splits them back.

import { BookOpenText, CirclePlay } from 'lucide-react'
import type { ComponentType } from 'react'
import type { ContentBlockItem } from './types'
import { EMPTY_GRAMMAR_TABLE, EMPTY_VOCAB_CARDS } from './types'

export type ContentDisplayType = 'reading' | 'video'

export const CONTENT_BLOCK_ID = 'content_block'
export const CONTENT_DISPLAY_TYPES: readonly ContentDisplayType[] = ['reading', 'video']

/** Used where the type isn't loaded (My Activities filter/cards, Public Lessons). */
export const CONTENT_BLOCK_COMBINED_LABEL = 'Reading / Video'

export const CONTENT_DISPLAY_META: Record<ContentDisplayType, {
  label: string
  description: string
  Icon: ComponentType<{ className?: string }>
}> = {
  reading: {
    label: 'Reading',
    description: 'A text for students to read, with discussion questions and a True/False check.',
    Icon: BookOpenText,
  },
  video: {
    label: 'Video',
    description: 'A YouTube video with an optional intro text and discussion questions.',
    Icon: CirclePlay,
  },
}

/** Has video → Video; everything else (text, grammar, vocab, no item yet) → Reading. */
export function getContentDisplayType(data: unknown): ContentDisplayType {
  if (typeof data !== 'object' || data === null) return 'reading'
  return (data as { type?: unknown }).type === 'video' ? 'video' : 'reading'
}

/** True when a Content Block item holds anything a student would see. */
export function hasContentBlockContent(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Partial<ContentBlockItem>
  const filled = (v: unknown) => typeof v === 'string' && v.trim() !== ''
  const some = (v: unknown) => Array.isArray(v) && v.length > 0
  return filled(d.text) || filled(d.videoUrl) || some(d.images)
    || some(d.discussionQuestions) || some(d.trueFalseCards)
    || some(d.grammarTable?.rows) || some(d.vocabCards?.cards)
}

/**
 * The one item a Content Block shows. A set should hold one item, but some
 * hold two (an empty preset + the real one, or the same video saved twice):
 * take the lowest position that has content, else the lowest position.
 * Use this everywhere a block is shown — editor, live session, preview.
 */
export function primaryContentBlockItem<T extends { data?: unknown; position?: number | null }>(
  items: ReadonlyArray<T> | null | undefined,
): T | undefined {
  if (!items || items.length === 0) return undefined
  const sorted = [...items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  return sorted.find(i => hasContentBlockContent(i.data)) ?? sorted[0]
}

/** From a set's embedded content_items — either full `data` or the `ctype`
 *  alias (`content_items(id, ctype:data->>type)`). */
export function contentDisplayTypeFromItems(
  items: ReadonlyArray<{ ctype?: string | null; data?: unknown; position?: number }> | null | undefined,
): ContentDisplayType {
  const first = primaryContentBlockItem(items)
  if (!first) return 'reading'
  return getContentDisplayType(first.data ?? { type: first.ctype })
}

/** Display label for any mechanic: Reading / Video for a Content Block whose
 *  type is known, the combined label when it isn't, `fallback` otherwise. */
export function mechanicDisplayLabel(
  mechanicId: string,
  displayType: ContentDisplayType | null | undefined,
  fallback: string,
): string {
  if (mechanicId !== CONTENT_BLOCK_ID) return fallback
  return displayType ? CONTENT_DISPLAY_META[displayType].label : CONTENT_BLOCK_COMBINED_LABEL
}

// ── Catalog ids (picker, Discover, favourites) ───────────────────────────────

export function contentBlockCatalogId(t: ContentDisplayType): string {
  return `${CONTENT_BLOCK_ID}:${t}`
}

/** 'content_block:video' → { mechanicId: 'content_block', displayType: 'video' };
 *  any other id → { mechanicId: id, displayType: null }. */
export function parseCatalogMechanicId(id: string): { mechanicId: string; displayType: ContentDisplayType | null } {
  const [base, variant] = id.split(':')
  if (base === CONTENT_BLOCK_ID && (variant === 'reading' || variant === 'video')) {
    return { mechanicId: CONTENT_BLOCK_ID, displayType: variant }
  }
  return { mechanicId: id, displayType: null }
}

/** Replace the one content_block catalog row with Reading + Video, then sort by name. */
export function expandCatalog<T extends { id: string; name: string; description: string | null }>(mechanics: T[]): T[] {
  return mechanics
    .flatMap(m => m.id !== CONTENT_BLOCK_ID ? [m] : CONTENT_DISPLAY_TYPES.map(t => ({
      ...m,
      id: contentBlockCatalogId(t),
      name: CONTENT_DISPLAY_META[t].label,
      description: CONTENT_DISPLAY_META[t].description,
    })))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Favourite row → catalog id. variant '' on content_block (pre-migration
 *  rows) counts as Reading. */
export function favoriteRowToCatalogId(row: { mechanic_id: string; variant?: string | null }): string {
  if (row.mechanic_id !== CONTENT_BLOCK_ID) return row.mechanic_id
  return contentBlockCatalogId(row.variant === 'video' ? 'video' : 'reading')
}

/** A blank item preset to the chosen mode — written when the set is created,
 *  so lists know the type before the tutor first edits. No nulls except the
 *  reserved imageLayout, same as the editor saves. */
export function emptyContentBlockItem(t: ContentDisplayType): ContentBlockItem {
  return {
    type: t === 'video' ? 'video' : 'text',
    text: '', videoUrl: '', videoStart: '', videoEnd: '',
    images: [], imageLayout: null,
    discussionQuestions: [], trueFalseCards: [],
    grammarTable: EMPTY_GRAMMAR_TABLE, vocabCards: EMPTY_VOCAB_CARDS,
  }
}

/** Video intro is shown to students only once a tutor has saved it from the
 *  Markdown editor — old video blocks can carry stale text nobody saw. */
export function hasVisibleVideoIntro(item: Pick<ContentBlockItem, 'type' | 'text' | 'textFormat'>): boolean {
  return item.type === 'video' && item.textFormat === 'markdown' && item.text.trim().length > 0
}

/** Mobile: intros up to this length are shown in full; longer ones collapse. */
export const VIDEO_INTRO_COLLAPSE_CHARS = 300
