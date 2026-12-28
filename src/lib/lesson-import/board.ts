// Pure helpers for putting a picture on a lesson's prepared Lesson Board
// through PUT /api/lessons/<id>/image with the board activity as "target"
// (docs/lesson-import.md «Lesson Board pictures»). The board is an Excalidraw
// scene stored in the set's single item (`data.snapshot`); a picture is an
// image element plus a file whose dataURL is the public URL of the uploaded
// picture — the same shape the editor writes after uploading an inserted image.
import type { LessonBoardSnapshot } from '@/lib/mechanics/lesson-board/types'
import type { ImageKind } from './image'

/** Widest a picture is placed on the board, in scene units (it keeps its
 *  proportions; the board zooms to fit its content when it opens). */
export const BOARD_IMAGE_MAX_WIDTH = 1600
/** Space between a picture added under the board's content and that content. */
export const BOARD_IMAGE_GAP = 60

export type BoardMode = 'replace' | 'add'

export function readBoardMode(value: unknown): BoardMode | { error: string } {
  if (value === undefined || value === 'replace') return 'replace'
  if (value === 'add') return 'add'
  return { error: '"board" must be "replace" (the board becomes this picture) or "add" (under what is there).' }
}

/** Pixel size of a WebP or JPEG, read from its header; null when unreadable. */
export function imageSize(bytes: Uint8Array, kind: ImageKind): { width: number; height: number } | null {
  if (kind.ext === 'webp') {
    const chunk = String.fromCharCode(...bytes.slice(12, 16))
    if (chunk === 'VP8X' && bytes.length >= 30) {
      const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16))
      const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16))
      return { width: w, height: h }
    }
    if (chunk === 'VP8 ' && bytes.length >= 30) {
      const w = (bytes[26] | (bytes[27] << 8)) & 0x3fff
      const h = (bytes[28] | (bytes[29] << 8)) & 0x3fff
      return w && h ? { width: w, height: h } : null
    }
    if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
      const b = bytes
      const w = 1 + (((b[22] & 0x3f) << 8) | b[21])
      const h = 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6))
      return { width: w, height: h }
    }
    return null
  }
  // JPEG: walk the markers to the first start-of-frame.
  let i = 2
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null
    const marker = bytes[i + 1]
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue }
    const len = (bytes[i + 2] << 8) | bytes[i + 3]
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isSof) {
      const h = (bytes[i + 5] << 8) | bytes[i + 6]
      const w = (bytes[i + 7] << 8) | bytes[i + 8]
      return w && h ? { width: w, height: h } : null
    }
    i += 2 + len
  }
  return null
}

type Box = { x: number; y: number; width: number; height: number }

/** Bottom-left of the board's visible content, or null for an empty board. */
function contentBottom(elements: unknown[]): { x: number; bottom: number } | null {
  let x = Infinity
  let bottom = -Infinity
  for (const raw of elements) {
    const el = raw as Partial<Box> & { isDeleted?: boolean }
    if (!el || el.isDeleted || typeof el.x !== 'number' || typeof el.y !== 'number') continue
    const h = typeof el.height === 'number' ? Math.max(0, el.height) : 0
    x = Math.min(x, el.x)
    bottom = Math.max(bottom, el.y + h)
  }
  return Number.isFinite(x) ? { x, bottom } : null
}

export interface BoardPicture {
  fileId: string
  elementId: string
  url: string
  mimeType: ImageKind['contentType']
  size: { width: number; height: number }
  locked: boolean
  now: number
  seed: number
}

/** The board's new snapshot with the picture: `replace` = only the picture
 *  (old elements marked deleted, so live copies reconcile), `add` = the
 *  picture under the existing content. */
export function boardWithPicture(current: LessonBoardSnapshot | null, mode: BoardMode, pic: BoardPicture): LessonBoardSnapshot {
  const scale = Math.min(1, BOARD_IMAGE_MAX_WIDTH / pic.size.width)
  const width = Math.round(pic.size.width * scale)
  const height = Math.round(pic.size.height * scale)
  const old = current?.elements ?? []
  const below = mode === 'add' ? contentBottom(old) : null
  const element = {
    id: pic.elementId,
    type: 'image',
    x: below ? below.x : 0,
    y: below ? below.bottom + BOARD_IMAGE_GAP : 0,
    width,
    height,
    angle: 0,
    strokeColor: 'transparent',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: null,
    seed: pic.seed,
    version: 1,
    versionNonce: pic.seed ^ 0x5bd1e995,
    isDeleted: false,
    boundElements: null,
    updated: pic.now,
    link: null,
    locked: pic.locked,
    status: 'saved',
    fileId: pic.fileId,
    scale: [1, 1],
    crop: null,
  }
  const file = { id: pic.fileId, mimeType: pic.mimeType, dataURL: pic.url, created: pic.now, lastRetrieved: pic.now }
  if (mode === 'add') {
    return { elements: [...old, element], files: { ...(current?.files ?? {}), [pic.fileId]: file } }
  }
  const removed = old.map(raw => {
    const el = raw as { isDeleted?: boolean; version?: number; updated?: number }
    return el?.isDeleted ? raw : { ...(raw as object), isDeleted: true, version: (el.version ?? 1) + 1, updated: pic.now }
  })
  return { elements: [...removed, element], files: { [pic.fileId]: file } }
}
