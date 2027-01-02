import { SCHOOL_NAME } from '@/lib/copy/positioning'

// How the site reads in search and link previews (owner, 2027-01-02): the
// EnGlobal online English school, in Ukrainian. Edugine is not named.
export const SITE_URL = 'https://www.edugine.app'
export const SITE_TITLE = `${SCHOOL_NAME} — онлайн-школа англійської мови`
export const SITE_DESCRIPTION =
  'Онлайн-школа англійської мови для дорослих: живі уроки з викладачем, англійська для роботи й бізнесу, безкоштовний тест рівня і карта ваших знань. Запишіться на пробний урок.'
export const SITE_KEYWORDS = [
  'онлайн-школа англійської мови', 'школа англійської мови', 'школа іноземних мов',
  'курси англійської онлайн', 'англійська для дорослих', 'бізнес англійська',
  'англійська з викладачем', 'тест рівня англійської', 'пробний урок англійської',
]
export const SITE_OG_IMAGE = { url: `${SITE_URL}/og-englobal.jpg`, width: 1200, height: 630, alt: SITE_TITLE }

/** Pages for teachers stay reachable by link but out of search (owner, 2027-01-02). */
export const NOINDEX = { index: false, follow: false } as const
