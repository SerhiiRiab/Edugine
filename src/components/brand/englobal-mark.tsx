// The EnGlobal school mark (the school's own logo, from the owner, 2026-12-29):
// overlapping lilac / teal / blue shapes with a white «EG». It goes on the
// pages students see (home, /start, the test, the student cabinet, the school
// cabinet). Platform pages (/teachers, the tutor cabinet, the live player)
// keep the Edugine mark: Edugine is the platform, EnGlobal is the school.
//
// The shapes are see-through, so on a dark or coloured background pass
// `tile` to set the mark on a small white tile; on white or light grey use it bare.

export function EnGlobalMark({ className = 'w-8 h-8', tile = false }: {
  className?: string
  tile?: boolean
}) {
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src="/englobal-mark.png" alt="" aria-hidden className={tile ? "w-[88%] h-[88%] object-contain" : `${className} object-contain`} />
  if (!tile) return img
  return (
    <span className={`${className} relative inline-flex shrink-0 items-center justify-center rounded-xl bg-white shadow-sm`} aria-hidden>
      {img}
    </span>
  )
}

// The «EnGlobal» wordmark from the school logo (grey letters, blue «G»),
// without the old «Modern training technologies» line. `tone`: 'dark' =
// grey letters for white / light grey backgrounds, 'light' = white letters
// for dark or coloured backgrounds. Size it by height (h-6 etc.).
export function EnGlobalWordmark({ tone = 'dark', className = 'h-6' }: {
  tone?: 'dark' | 'light'
  className?: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tone === 'light' ? '/englobal-wordmark-white.png' : '/englobal-wordmark.png'}
      alt="EnGlobal"
      width={596}
      height={119}
      className={`${className} relative w-auto`}
    />
  )
}
