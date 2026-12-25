// Pure checks for PUT /api/lessons/<id>/image (admin key): a cover or a
// simulation scene image sent as base64. Only WebP or JPEG (what the editor
// stores after compressing), at most IMAGE_API_MAX_BYTES once decoded.
/** Fits the API's 512 KB JSON body as base64 (4/3 of the bytes). A cover at
 *  1280 px WebP is ~40–80 KB, a scene at 1920 px ~80–150 KB. */
export const IMAGE_API_MAX_BYTES = 380 * 1024

export type ImageKind = { ext: 'webp' | 'jpg'; contentType: 'image/webp' | 'image/jpeg' }

export function sniffImage(bytes: Uint8Array): ImageKind | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to))
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', contentType: 'image/webp' }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', contentType: 'image/jpeg' }
  return null
}

export type ImageRequest =
  | { ok: true; target: 'cover' | { activity: string; item?: number }; bytes: Uint8Array; kind: ImageKind }
  | { ok: false; error: string }

export function readImageRequest(body: unknown): ImageRequest {
  const b = (body ?? {}) as { target?: unknown; image?: unknown; item?: unknown }
  if (typeof b.target !== 'string' || !b.target) return { ok: false, error: '"target" must be "cover" or an activity id.' }
  if (typeof b.image !== 'string' || !b.image) return { ok: false, error: '"image" must be the picture as base64 (WebP or JPEG).' }
  const raw = b.image.replace(/^data:image\/[a-z]+;base64,/, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return { ok: false, error: '"image" is not valid base64.' }
  const bytes = Uint8Array.from(Buffer.from(raw, 'base64'))
  if (bytes.length > IMAGE_API_MAX_BYTES) return { ok: false, error: `The image is ${Math.round(bytes.length / 1024)} KB; the maximum is ${IMAGE_API_MAX_BYTES / 1024} KB. Compress it first (WebP, 1280–1920 px).` }
  const kind = sniffImage(bytes)
  if (!kind) return { ok: false, error: 'Only WebP or JPEG images are accepted.' }
  if (b.item !== undefined && (!Number.isInteger(b.item) || (b.item as number) < 1 || b.target === 'cover')) {
    return { ok: false, error: '"item" must be an item number (from 1) of an activity.' }
  }
  return { ok: true, target: b.target === 'cover' ? 'cover' : { activity: b.target, ...(b.item !== undefined ? { item: b.item as number } : {}) }, bytes, kind }
}
