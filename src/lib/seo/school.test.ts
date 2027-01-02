import { describe, it, expect } from 'vitest'
import { siteUrlFrom, FALLBACK_SITE_URL, SITE_URL, SITE_HOST, isOwnSiteLink } from './school'

describe('site address', () => {
  it('stays https://www.edugine.app without NEXT_PUBLIC_SITE_URL', () => {
    expect(FALLBACK_SITE_URL).toBe('https://www.edugine.app')
    expect(siteUrlFrom(undefined)).toBe('https://www.edugine.app')
    expect(siteUrlFrom('')).toBe('https://www.edugine.app')
    expect(siteUrlFrom('  ')).toBe('https://www.edugine.app')
    expect(siteUrlFrom('englobal.com.ua')).toBe('https://www.edugine.app')
  })

  it('takes the variable and drops a trailing slash', () => {
    expect(siteUrlFrom('https://www.englobal.com.ua')).toBe('https://www.englobal.com.ua')
    expect(siteUrlFrom('https://www.englobal.com.ua/')).toBe('https://www.englobal.com.ua')
    expect(siteUrlFrom(' https://englobal.com.ua// ')).toBe('https://englobal.com.ua')
  })

  it('SITE_URL follows the environment of this run', () => {
    expect(SITE_URL).toBe(siteUrlFrom(process.env.NEXT_PUBLIC_SITE_URL))
    expect(SITE_URL.endsWith('/')).toBe(false)
    expect(SITE_HOST.startsWith('www.')).toBe(false)
  })

  it('own links: the current host and the old edugine.app', () => {
    expect(isOwnSiteLink(`${SITE_URL}/blog/x`)).toBe(true)
    expect(isOwnSiteLink('https://edugine.app/lessons/a')).toBe(true)
    expect(isOwnSiteLink('https://www.edugine.app/lessons/a')).toBe(true)
    expect(isOwnSiteLink('https://example.com/edugine.app')).toBe(false)
    expect(isOwnSiteLink('not a url')).toBe(false)
  })
})
