// Call links (Zoom / Meet / Teams) for live lessons (134). Pure, tested.

export const CALL_LINK_MAX = 500

/** Clean a typed link: '' → null (clear); only https URLs, ≤ 500 chars. */
export function cleanCallLink(raw: unknown): { ok: true; url: string | null } | { ok: false; error: string } {
  const s = typeof raw === 'string' ? raw.trim() : ''
  if (!s) return { ok: true, url: null }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`
  if (withScheme.length > CALL_LINK_MAX) return { ok: false, error: 'The link is too long.' }
  let u: URL
  try {
    u = new URL(withScheme)
  } catch {
    return { ok: false, error: 'This doesn’t look like a link.' }
  }
  if (u.protocol !== 'https:' || !u.hostname.includes('.')) return { ok: false, error: 'Use an https:// link (Zoom, Google Meet, Teams…).' }
  return { ok: true, url: u.toString() }
}

/** Which link an invited student sees: the session's one-off link, else
 *  their own, else the first of the host's groups they are in that has one. */
export function resolveCallLink(input: {
  sessionLink: string | null
  studentLink: string | null
  groupLinks: (string | null)[]
}): string | null {
  return input.sessionLink || input.studentLink || input.groupLinks.find(l => !!l) || null
}

/** A short label for a link: «Zoom», «Google Meet», «Teams», else the host. */
export function callLinkLabel(url: string): string {
  let host = ''
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Call'
  }
  if (/(^|\.)zoom\.us$/.test(host)) return 'Zoom'
  if (host === 'meet.google.com') return 'Google Meet'
  if (/teams\.(microsoft|live)\.com$/.test(host)) return 'Teams'
  return host
}

export interface HostCallLink { url: string; label: string; who: string[] }

/** The calls a host may need for a live lesson: the one-off link alone when
 *  set, else each distinct link the invited students see, with who uses it. */
export function hostCallLinks(sessionLink: string | null, students: { name: string; link: string | null }[]): HostCallLink[] {
  if (sessionLink) return [{ url: sessionLink, label: callLinkLabel(sessionLink), who: [] }]
  const byUrl = new Map<string, string[]>()
  for (const s of students) {
    if (!s.link) continue
    byUrl.set(s.link, [...(byUrl.get(s.link) ?? []), s.name])
  }
  return [...byUrl].map(([url, who]) => ({ url, label: callLinkLabel(url), who }))
}
