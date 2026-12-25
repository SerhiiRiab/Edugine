import { describe, expect, it } from 'vitest'
import { callLinkLabel, cleanCallLink, hostCallLinks, resolveCallLink } from './call-links'

describe('call links (134)', () => {
  it('cleans typed links', () => {
    expect(cleanCallLink('  ')).toEqual({ ok: true, url: null })
    expect(cleanCallLink('meet.google.com/abc-defg-hij')).toEqual({ ok: true, url: 'https://meet.google.com/abc-defg-hij' })
    expect(cleanCallLink('https://us02web.zoom.us/j/123?pwd=x')).toEqual({ ok: true, url: 'https://us02web.zoom.us/j/123?pwd=x' })
    expect(cleanCallLink('http://zoom.us/j/1').ok).toBe(false)
    expect(cleanCallLink('javascript:alert(1)').ok).toBe(false)
    expect(cleanCallLink('hello').ok).toBe(false)
    expect(cleanCallLink('https://a.com/' + 'x'.repeat(600)).ok).toBe(false)
  })
  it('one-off beats the student’s link, which beats the group’s', () => {
    expect(resolveCallLink({ sessionLink: 'S', studentLink: 'P', groupLinks: ['G'] })).toBe('S')
    expect(resolveCallLink({ sessionLink: null, studentLink: 'P', groupLinks: ['G'] })).toBe('P')
    expect(resolveCallLink({ sessionLink: null, studentLink: null, groupLinks: [null, 'G'] })).toBe('G')
    expect(resolveCallLink({ sessionLink: null, studentLink: null, groupLinks: [] })).toBeNull()
  })
  it('labels', () => {
    expect(callLinkLabel('https://us02web.zoom.us/j/1')).toBe('Zoom')
    expect(callLinkLabel('https://meet.google.com/x')).toBe('Google Meet')
    expect(callLinkLabel('https://teams.microsoft.com/l/x')).toBe('Teams')
    expect(callLinkLabel('https://www.whereby.com/r')).toBe('whereby.com')
  })
})

describe('hostCallLinks', () => {
  it('the one-off link wins; else distinct links with who uses them', () => {
    expect(hostCallLinks('https://zoom.us/j/1', [{ name: 'A', link: 'https://meet.google.com/x' }])).toEqual([{ url: 'https://zoom.us/j/1', label: 'Zoom', who: [] }])
    expect(hostCallLinks(null, [
      { name: 'A', link: 'https://zoom.us/j/2' }, { name: 'B', link: 'https://zoom.us/j/2' }, { name: 'C', link: null },
      { name: 'D', link: 'https://meet.google.com/y' },
    ])).toEqual([
      { url: 'https://zoom.us/j/2', label: 'Zoom', who: ['A', 'B'] },
      { url: 'https://meet.google.com/y', label: 'Google Meet', who: ['D'] },
    ])
    expect(hostCallLinks(null, [])).toEqual([])
  })
})
