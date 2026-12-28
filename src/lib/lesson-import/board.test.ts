import { describe, expect, it } from 'vitest'
import { boardWithPicture, imageSize, readBoardMode, BOARD_IMAGE_MAX_WIDTH } from './board'
import { sniffImage } from './image'

const webpVp8x = (w: number, h: number) => {
  const b = new Uint8Array(30)
  b.set([...'RIFF'].map(c => c.charCodeAt(0)), 0)
  b.set([...'WEBPVP8X'].map(c => c.charCodeAt(0)), 8)
  b[24] = (w - 1) & 0xff; b[25] = ((w - 1) >> 8) & 0xff; b[26] = ((w - 1) >> 16) & 0xff
  b[27] = (h - 1) & 0xff; b[28] = ((h - 1) >> 8) & 0xff; b[29] = ((h - 1) >> 16) & 0xff
  return b
}
const jpeg = (w: number, h: number) => new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00,
  0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 0xff, w >> 8, w & 0xff, 3, 0, 0, 0,
])
const pic = { fileId: 'f1', elementId: 'e1', url: 'https://x/f1.webp', mimeType: 'image/webp' as const, size: { width: 1920, height: 1080 }, locked: true, now: 1, seed: 7 }

describe('board pictures', () => {
  it('reads WebP and JPEG sizes', () => {
    const w = webpVp8x(1920, 1080)
    expect(imageSize(w, sniffImage(w)!)).toEqual({ width: 1920, height: 1080 })
    const j = jpeg(1280, 720)
    expect(imageSize(j, sniffImage(j)!)).toEqual({ width: 1280, height: 720 })
  })

  it('checks the mode', () => {
    expect(readBoardMode(undefined)).toBe('replace')
    expect(readBoardMode('add')).toBe('add')
    expect(typeof readBoardMode('top')).toBe('object')
  })

  it('replace: only the picture, old elements deleted, scaled to the max width', () => {
    const snap = boardWithPicture({ elements: [{ id: 'old', x: 0, y: 0, width: 10, height: 10, version: 3 }], files: { old: {} } }, 'replace', pic)
    const [old, img] = snap.elements as Record<string, unknown>[]
    expect(old).toMatchObject({ id: 'old', isDeleted: true, version: 4 })
    expect(img).toMatchObject({ type: 'image', fileId: 'f1', x: 0, y: 0, width: BOARD_IMAGE_MAX_WIDTH, height: 900, locked: true })
    expect(Object.keys(snap.files)).toEqual(['f1'])
  })

  it('add: under the existing content, files kept', () => {
    const snap = boardWithPicture({ elements: [{ id: 'a', x: 100, y: 50, width: 300, height: 200 }], files: { a: {} } }, 'add', { ...pic, size: { width: 800, height: 400 } })
    const img = snap.elements[1] as Record<string, unknown>
    expect(img).toMatchObject({ x: 100, y: 310, width: 800, height: 400 })
    expect(Object.keys(snap.files).sort()).toEqual(['a', 'f1'])
  })
})
