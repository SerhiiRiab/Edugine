import { SCHOOL_NAME } from '@/lib/copy/positioning'

// How the site reads in search and link previews (owner, 2027-01-02): the
// EnGlobal online English school, in Ukrainian. Edugine is not named.
/** The site's address, in one place: NEXT_PUBLIC_SITE_URL (set in Vercel;
 *  the move to englobal.com.ua changes only that), else the current domain.
 *  No trailing slash. */
export const FALLBACK_SITE_URL = 'https://www.edugine.app'
export const SITE_URL = siteUrlFrom(process.env.NEXT_PUBLIC_SITE_URL)
/** The host without www, for text like «englobal.com.ua/lessons/». */
export const SITE_HOST = new URL(SITE_URL).host.replace(/^www\./, '')

export function siteUrlFrom(value: string | undefined): string {
  const url = (value?.trim() || FALLBACK_SITE_URL).replace(/\/+$/, '')
  try { new URL(url); return url } catch { return FALLBACK_SITE_URL }
}

/** A link to our own site: the current address or the old edugine.app. */
export function isOwnSiteLink(href: string): boolean {
  try {
    const host = new URL(href).host.replace(/^www\./, '')
    return host === SITE_HOST || host === 'edugine.app'
  } catch { return false }
}
export const SITE_TITLE = `${SCHOOL_NAME} — онлайн-школа англійської мови`
export const SITE_DESCRIPTION =
  'Онлайн-школа англійської мови для дорослих: живі уроки з викладачем, англійська для роботи й бізнесу, безкоштовний тест рівня і карта ваших знань. Запишіться на пробний урок.'
export const SITE_KEYWORDS = [
  'онлайн-школа англійської мови', 'школа англійської мови', 'школа іноземних мов',
  'курси англійської онлайн', 'англійська для дорослих', 'бізнес англійська',
  'англійська з викладачем', 'тест рівня англійської', 'пробний урок англійської',
]
export const SITE_OG_IMAGE = { url: `${SITE_URL}/og-englobal.jpg?v=2`, width: 1200, height: 630, alt: SITE_TITLE }

/** Pages for teachers stay reachable by link but out of search (owner, 2027-01-02). */
export const NOINDEX = { index: false, follow: false } as const
