// The EnGlobal school mark (owner's pick, 2026-12-29): «EnG» on a rounded
// tile, the «G» in a second colour, the same letters as the wordmark.
// `variant`: 'ink' (main: dark grey tile, white «En», logo blue «G» #00A8D0) or
// 'blue' (logo blue tile, white «En», dark grey «G»). It is the app / tab
// icon and the avatar; headers show the wordmark alone (EnGlobalWordmark).
// Platform pages keep the EnGlobal mark: EnGlobal is the platform, EnGlobal
// is the school.
export function EnGlobalMark({ variant = 'ink', className = 'w-8 h-8' }: {
  variant?: 'ink' | 'blue'
  className?: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={variant === 'blue' ? '/englobal-mark-blue.svg' : '/englobal-mark.svg'}
      alt=""
      aria-hidden
      className={`${className} shrink-0`}
    />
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

// Tab and home-screen icons for the pages students see (their own
// `metadata.icons`); the rest of the site keeps the EnGlobal favicon.
export const ENGLOBAL_ICONS = {
  icon: [
    { url: '/englobal-mark.svg', type: 'image/svg+xml' },
    { url: '/englobal-icon-32.png', sizes: '32x32', type: 'image/png' },
  ],
  apple: '/englobal-apple-icon.png',
}
