'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { pageLang } from '@/lib/seo/page-lang'

/** Keeps <html lang> right after client-side navigations (the inline script
 *  in the root layout sets it on the first load). */
export function HtmlLang() {
  const pathname = usePathname()
  useEffect(() => {
    document.documentElement.lang = pageLang(pathname ?? '/')
  }, [pathname])
  return null
}
