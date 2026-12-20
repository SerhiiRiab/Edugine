import { describe, expect, it } from 'vitest'
import { readImageRequest, sniffImage, IMAGE_API_MAX_BYTES } from './image'

const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(20)])
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)])

describe('lesson image API checks', () => {
  it('recognises WebP and JPEG only', () => {
    expect(sniffImage(webp)?.ext).toBe('webp')
    expect(sniffImage(jpeg)?.ext).toBe('jpg')
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull()
  })
  it('reads a cover and a scene target', () => {
    const cover = readImageRequest({ target: 'cover', image: webp.toString('base64') })
    expect(cover.ok && cover.target).toBe('cover')
    const scene = readImageRequest({ target: 'abc', image: 'data:image/jpeg;base64,' + jpeg.toString('base64') })
    expect(scene.ok && scene.target).toEqual({ activity: 'abc' })
  })
  it('refuses a missing target, bad base64, PNG and oversize images', () => {
    expect(readImageRequest({ image: webp.toString('base64') }).ok).toBe(false)
    expect(readImageRequest({ target: 'cover', image: 'not base64!' }).ok).toBe(false)
    expect(readImageRequest({ target: 'cover', image: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8, 9]).toString('base64') }).ok).toBe(false)
    const big = Buffer.concat([webp, Buffer.alloc(IMAGE_API_MAX_BYTES)])
    expect(readImageRequest({ target: 'cover', image: big.toString('base64') }).ok).toBe(false)
  })
})
