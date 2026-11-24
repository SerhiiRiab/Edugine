import { LESSON_IMAGE_MAX_BYTES, LESSON_IMAGE_MAX_WIDTH, LESSON_IMAGE_TYPES } from '@/lib/lesson-images'

const QUALITY = 0.82
// A very tall picture would blow past canvas limits; covers are shown 16:9, so
// nothing is lost by capping the height too.
const MAX_HEIGHT = 2400

/** Message to show the tutor, or null if the file is acceptable. */
export function lessonImageFileError(file: { type: string; size: number }): string | null {
  if (!LESSON_IMAGE_TYPES.includes(file.type)) return 'Please choose a JPG, PNG or WebP image'
  if (file.size > LESSON_IMAGE_MAX_BYTES) return 'Image is too large — the maximum is 5MB'
  return null
}

export function fitImage(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, LESSON_IMAGE_MAX_WIDTH / width, MAX_HEIGHT / height)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY))
}

/** Browser-only. Resizes and re-encodes to WebP, or JPEG where the browser
 *  can't encode WebP (it silently hands back a PNG instead). Re-encoding also
 *  drops EXIF data such as GPS coordinates. */
export async function compressLessonImage(file: File): Promise<{ blob: Blob; ext: 'webp' | 'jpg' }> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = objectUrl
    await img.decode()

    const { width, height } = fitImage(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(img, 0, 0, width, height)

    const webp = await toBlob(canvas, 'image/webp')
    if (webp?.type === 'image/webp') return { blob: webp, ext: 'webp' }

    // JPEG has no transparency — put white behind the picture, not black.
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    const jpeg = await toBlob(canvas, 'image/jpeg')
    if (jpeg?.type !== 'image/jpeg') throw new Error('Could not encode image')
    return { blob: jpeg, ext: 'jpg' }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
