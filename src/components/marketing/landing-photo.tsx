import Image from 'next/image'

// Photo slots of the landing page. A slot shows its photo once the file is
// in public/landing/ and listed here; until then nothing (the hero and the
// teacher block lead with real screenshots, the photo strip is hidden). Prompts for the photos:
// docs/content/landing-photo-prompts.md.
export const LANDING_PHOTOS: Record<'hero' | 'student' | 'teacher' | 'group' | 'words', string | null> = {
  hero: null,      // /landing/hero.webp
  student: null,   // /landing/student.webp
  teacher: null,   // /landing/teacher.webp
  group: null,     // /landing/group.webp
  words: null,     // /landing/words.webp
}

export function hasLandingPhoto(slot: keyof typeof LANDING_PHOTOS): boolean {
  return LANDING_PHOTOS[slot] !== null
}

/** The slot's photo, or nothing until the file is added (the page is designed to look finished without it). */
export function LandingPhoto({ slot, alt, className = '', priority = false, sizes = '(min-width: 1024px) 50vw, 100vw' }: {
  slot: keyof typeof LANDING_PHOTOS
  alt: string
  className?: string
  priority?: boolean
  sizes?: string
}) {
  const src = LANDING_PHOTOS[slot]
  if (!src) return null
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover" />
    </div>
  )
}
