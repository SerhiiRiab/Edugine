import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { FIRST_TOUCH_COOKIE, FIRST_TOUCH_MAX_AGE_S, encodeFirstTouch } from '@/lib/analytics/first-touch'

const supabaseConfigured =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith('https://') &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.length! > 20

// getSession() normally reads the JWT straight from the cookie, but it hits
// the network to refresh an expired token — and this middleware runs on
// nearly every route (see matcher in src/middleware.ts). If Supabase Auth
// is slow or down, that await hangs until Vercel's own platform timeout
// kills the function, taking the entire site down with it (incident
// 2026-07-05: a bloated lesson-board row degraded Supabase enough that
// this alone produced a site-wide 504, unrelated pages included). Capping
// it here means a Supabase outage degrades to "routing decisions are
// stale," not "nothing loads."
const SESSION_CHECK_TIMEOUT_MS = 5000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | 'timeout'> {
  return Promise.race([
    promise,
    new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), ms)),
  ])
}

// Heartbeat for admin visibility (profiles.last_seen_at) — see 073_profiles_last_seen.sql.
// Gated by a plain (non-httpOnly-sensitive, just a throttle marker) cookie so the
// actual DB write happens at most once per day per browser, not on every request —
// this middleware runs on nearly every route, and 073's own comment references the
// same 2026-07-05 incident that motivated SESSION_CHECK_TIMEOUT_MS above.
const LAST_SEEN_COOKIE = 'eg_last_seen'
const LAST_SEEN_THROTTLE_MS = 24 * 60 * 60 * 1000
const LAST_SEEN_TIMEOUT_MS = 3000

// First-touch attribution (077_funnel_tracking.sql): on an anonymous
// visitor's first real page load, remember the landing path, utm_source and
// external referrer until they sign up. Only top-level document navigations
// count — not RSC fetches, prefetches or API calls — and an existing cookie
// is never overwritten (first touch wins).
function captureFirstTouch(request: NextRequest, response: NextResponse) {
  if (request.method !== 'GET') return
  if (request.cookies.has(FIRST_TOUCH_COOKIE)) return
  const dest = request.headers.get('sec-fetch-dest')
  const isDocument = dest
    ? dest === 'document'
    : (request.headers.get('accept') ?? '').includes('text/html')
  if (!isDocument || request.headers.has('rsc') || request.headers.has('next-router-prefetch')) return

  const { pathname, searchParams, host } = request.nextUrl
  if (/^\/(api|admin|studio|_next)(\/|$)/.test(pathname)) return

  let referrer: string | null = null
  const rawReferrer = request.headers.get('referer')
  if (rawReferrer) {
    try {
      if (new URL(rawReferrer).host !== host) referrer = rawReferrer.slice(0, 500)
    } catch { /* malformed — ignore */ }
  }

  response.cookies.set(FIRST_TOUCH_COOKIE, encodeFirstTouch({
    signup_source: pathname.slice(0, 300),
    utm_source: searchParams.get('utm_source')?.slice(0, 100) || null,
    referrer,
  }), {
    maxAge: FIRST_TOUCH_MAX_AGE_S,
    sameSite: 'lax',
    path: '/',
  })
}

export async function updateSession(request: NextRequest) {
  if (!supabaseConfigured) return NextResponse.next({ request })

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Read session from cookie — no network round-trip in the common case,
  // safe for routing decisions. Page/layout components call getUser() for
  // secure DB access, so if Supabase can't answer in time we fail open
  // below rather than block the request indefinitely.
  const result = await withTimeout(supabase.auth.getSession(), SESSION_CHECK_TIMEOUT_MS)
  if (result === 'timeout') {
    console.warn('[middleware] supabase.auth.getSession() timed out, passing request through')
    return supabaseResponse
  }
  const user = result.data.session?.user ?? null

  if (!user) captureFirstTouch(request, supabaseResponse)

  if (user) {
    const cookieValue = request.cookies.get(LAST_SEEN_COOKIE)?.value
    const lastMarked = cookieValue ? Number(cookieValue) : 0
    if (!lastMarked || Date.now() - lastMarked > LAST_SEEN_THROTTLE_MS) {
      const now = Date.now()
      supabaseResponse.cookies.set(LAST_SEEN_COOKIE, String(now), {
        maxAge: LAST_SEEN_THROTTLE_MS / 1000,
        httpOnly: true,
        sameSite: 'lax',
      })
      // Best-effort — a failed/slow heartbeat must never block routing.
      await withTimeout(
        Promise.resolve(
          supabase.from('profiles').update({ last_seen_at: new Date(now).toISOString() }).eq('id', user.id),
        ),
        LAST_SEEN_TIMEOUT_MS,
      )
    }
  }

  const { pathname } = request.nextUrl

  // Unauthenticated → cabinets send you to their sign-in page. Role checks
  // (student vs tutor vs coordinator) happen in each cabinet's layout, which
  // reads the role from the DB — see lib/auth/current-profile.ts.
  if (!user && (pathname.startsWith('/tutor') || pathname.startsWith('/school') || pathname.startsWith('/hr'))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
  if (!user && pathname.startsWith('/student')) {
    const url = request.nextUrl.clone()
    url.pathname = '/start/login'
    return NextResponse.redirect(url)
  }

  // Authenticated → skip the homepage and auth pages, honour ?redirect= or
  // fall back to the role router (/go → the cabinet of the user's role)
  if (user && (pathname === '/' || pathname === '/login' || pathname === '/signup' || pathname === '/forgot-password')) {
    const url = request.nextUrl.clone()
    const redirectTo = request.nextUrl.searchParams.get('redirect')
    url.pathname = redirectTo || '/go'
    url.search = ''
    return NextResponse.redirect(url)
  }

  // Admin routes — only allow the designated admin email
  if (pathname.startsWith('/admin') || pathname.startsWith('/studio')) {
    if (!user || user.email !== 'ryabushey@gmail.com') {
      const url = request.nextUrl.clone()
      url.pathname = user ? '/tutor/dashboard' : '/login'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
