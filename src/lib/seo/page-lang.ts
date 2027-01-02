// Which language a page is in, for <html lang> (owner, 2026-12-19). Student
// pages are Ukrainian; staff and teacher pages English. Kept as one regex so
// the inline head script (before first paint) and the client component
// (after client-side navigations) agree.
export const UK_PATH_SOURCE = '^/(?:$|start(?:/|$)|student(?:/|$)|test(?:/|$)|school(?:/|$)|hr(?:/|$))'

export function pageLang(pathname: string): 'uk' | 'en' {
  return new RegExp(UK_PATH_SOURCE).test(pathname) ? 'uk' : 'en'
}
