'use client'

import { useState, type ReactNode } from 'react'
import Image from 'next/image'
import { GraduationCap } from 'lucide-react'
import { isLessonImageUrl } from '@/lib/lesson-images'

// Remembers which URL failed (not just "failed"), so swapping in a new image
// gets a fresh attempt.
function useImageSrc(src: string | null | undefined) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const valid = isLessonImageUrl(src) ? src : null
  return {
    src: valid !== null && valid !== failedSrc ? valid : null,
    onError: () => setFailedSrc(valid),
  }
}

function Placeholder({ icon, compact }: { icon?: ReactNode; compact?: boolean }) {
  return (
    <div
      aria-hidden
      data-lesson-placeholder
      className="absolute inset-0 flex items-center justify-center overflow-hidden
        bg-gradient-to-br from-violet-100 via-indigo-100 to-sky-100 text-violet-600"
    >
      {compact ? (
        <span className="[&>svg]:w-4 [&>svg]:h-4">{icon ?? <GraduationCap />}</span>
      ) : (
        <>
          <span className="absolute -top-10 -right-8 w-32 h-32 rounded-full bg-white/40" />
          <span className="absolute -bottom-14 -left-8 w-36 h-36 rounded-full bg-violet-200/40" />
          <span className="relative flex items-center justify-center w-14 h-14 rounded-2xl bg-white/80 shadow-sm
            [&>svg]:w-7 [&>svg]:h-7">
            {icon ?? <GraduationCap />}
          </span>
        </>
      )}
    </div>
  )
}

/** 16:9 thumbnail for lesson cards and rows. Always occupies the same box —
 *  no cover, an unusable URL and a failed load all show the placeholder. */
export function LessonCover({
  src, icon, sizes, compact, className = '',
}: {
  src: string | null | undefined
  /** Placeholder icon element. Sized here, so pass it bare. */
  icon?: ReactNode
  sizes: string
  /** Small row thumbnail: plain icon, no decoration. */
  compact?: boolean
  className?: string
}) {
  const image = useImageSrc(src)
  return (
    <div className={`relative aspect-video overflow-hidden bg-violet-50 ${className}`}>
      {image.src
        // Decorative: the lesson title is always right next to it.
        ? <Image src={image.src} alt="" fill sizes={sizes} className="object-cover" onError={image.onError} />
        : <Placeholder icon={icon} compact={compact} />}
    </div>
  )
}

/** Cover header with text on it, always over a dark gradient. Only render this
 *  when isLessonImageUrl(src) — a lesson without a cover keeps its own header.
 *  If the file turns out to be missing, the box and text stay on a brand
 *  gradient. */
export function LessonCoverBanner({
  src, sizes, className = '', children,
}: {
  src: string
  sizes: string
  className?: string
  children?: ReactNode
}) {
  const image = useImageSrc(src)
  return (
    <div className={`relative aspect-video overflow-hidden bg-gradient-to-br from-violet-700 via-indigo-700 to-blue-700 ${className}`}>
      {image.src && (
        <Image src={image.src} alt="" fill sizes={sizes} loading="eager" className="object-cover" onError={image.onError} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">{children}</div>
    </div>
  )
}

/** Scene image above a simulation panel. 16:9, at most 25vh tall on phones and
 *  30vh on larger screens, so the scenario / role card below stays in view.
 *  Renders nothing without a usable image or after a failed load: the activity
 *  then looks exactly as it does without one. */
export function SceneImage({ src, className = '' }: { src: string | null | undefined; className?: string }) {
  const image = useImageSrc(src)
  if (!image.src) return null
  return (
    <div className={`shrink-0 ${className}`}>
      {/* Width is derived from the height cap so the box stays 16:9. */}
      <div
        data-scene-image
        className="relative mx-auto aspect-video w-[min(100%,calc(25vh*16/9))] md:w-[min(100%,calc(30vh*16/9))]
          overflow-hidden rounded-2xl bg-violet-500/10"
      >
        <Image
          src={image.src}
          alt="Scene illustration"
          fill
          sizes="(min-width: 768px) 54vh, 45vh"
          loading="eager"
          className="object-cover"
          onError={image.onError}
        />
      </div>
    </div>
  )
}
