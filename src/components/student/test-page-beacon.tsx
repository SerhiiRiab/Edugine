'use client'

import { useEffect } from 'react'
import { trackTestPageView } from '@/lib/actions/funnel'

/** Logs one «test page viewed» funnel event per visitor (092). */
export function TestPageBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    trackTestPageView(slug).catch(() => undefined)
  }, [slug])
  return null
}
