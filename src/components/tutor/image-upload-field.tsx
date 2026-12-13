'use client'

import { useRef, useState } from 'react'
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { LESSON_IMAGE_BUCKET, LESSON_IMAGE_MAX_BYTES, LESSON_IMAGE_TYPES, isLessonImageUrl } from '@/lib/lesson-images'
import { compressLessonImage, lessonImageFileError } from '@/lib/compress-lesson-image'
import { LessonCover } from '@/components/lessons/lesson-image'

interface Props {
  label: string
  initialUrl: string | null
  /** Persists the URL (null removes the image). */
  onSave: (url: string | null) => Promise<{ error?: string }>
}

export function ImageUploadField({ label, initialUrl, onSave }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState<string | null>(isLessonImageUrl(initialUrl) ? initialUrl : null)
  const [busy, setBusy] = useState(false)

  async function handleFile(file: File) {
    const problem = lessonImageFileError(file)
    if (problem) { toast.error(problem); return }

    setBusy(true)
    try {
      const { blob, ext } = await compressLessonImage(file)
      if (blob.size > LESSON_IMAGE_MAX_BYTES) { toast.error('Image is too large — the maximum is 5MB'); return }

      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { toast.error('Your session could not be verified — please try again.'); return }

      // A new name every time: files are never overwritten, so a replaced image
      // can't be served stale and copies of the lesson keep theirs.
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`
      const bucket = supabase.storage.from(LESSON_IMAGE_BUCKET)
      const { error: uploadError } = await bucket.upload(path, blob, {
        contentType: blob.type,
        cacheControl: '31536000',
      })
      if (uploadError) throw uploadError

      const nextUrl = bucket.getPublicUrl(path).data.publicUrl
      const { error } = await onSave(nextUrl)
      if (error) { toast.error(error); return }
      setUrl(nextUrl)
      toast.success('Image saved')
    } catch (err) {
      // Say why: storage refusals (missing bucket, policy, size, type) used to
      // all look the same, which made them impossible to diagnose.
      console.error('Lesson image upload failed', err)
      const reason = err instanceof Error && err.message ? err.message : ''
      toast.error(reason
        ? `Could not upload that image: ${reason}`
        : 'Could not upload that image — please try another one')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove() {
    setBusy(true)
    try {
      const { error } = await onSave(null)
      if (error) { toast.error(error); return }
      setUrl(null)
    } catch {
      toast.error('Failed to remove the image')
    } finally {
      setBusy(false)
    }
  }

  const buttonClass = `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs
    font-semibold text-slate-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`

  return (
    <div className="p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
        {label} <span className="normal-case font-normal tracking-normal">(optional)</span>
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={LESSON_IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so picking the same file again still fires
          if (file) handleFile(file)
        }}
      />

      {url ? (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <LessonCover src={url} sizes="288px" className="w-full max-w-72 rounded-xl border border-slate-100" />
          <div className="flex items-center gap-2">
            <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}
              className={`${buttonClass} hover:border-violet-300 hover:text-violet-700 hover:bg-violet-50`}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Replace
            </button>
            <button type="button" disabled={busy} onClick={handleRemove}
              className={`${buttonClass} hover:border-red-200 hover:text-red-600 hover:bg-red-50`}>
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}
          className="w-full max-w-72 aspect-video flex flex-col items-center justify-center gap-2 rounded-xl border-2
            border-dashed border-slate-200 text-slate-400 hover:border-violet-300 hover:text-violet-600
            hover:bg-violet-50/50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
          {busy
            ? <><Loader2 className="w-6 h-6 animate-spin" /><span className="text-xs font-semibold">Uploading…</span></>
            : <><ImagePlus className="w-6 h-6" /><span className="text-xs font-semibold">Upload image</span></>}
        </button>
      )}

      <p className="text-xs text-slate-400">Recommended 16:9, max 5MB</p>
    </div>
  )
}
