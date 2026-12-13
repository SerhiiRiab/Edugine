import { NextResponse } from 'next/server'
import { startOrResumeSelfTest } from '@/lib/actions/self-test'

// Create or resume the signed-in student's session for this test, then
// send them into it. A GET so it works as a plain redirect target.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const base = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  const testPage = `${base}/test/${encodeURIComponent(slug)}`

  const result = await startOrResumeSelfTest(slug)
  switch (result.status) {
    case 'ok':          return NextResponse.redirect(`${base}/play/${result.code}`)
    case 'finished':    return NextResponse.redirect(`${base}/student?test=done`)
    case 'not_student': return NextResponse.redirect(testPage)
    case 'not_found':   return NextResponse.redirect(`${base}/student`)
    case 'error':       return NextResponse.redirect(`${testPage}?error=1`)
  }
}
