import type { Metadata } from 'next'
import { NOINDEX } from '@/lib/seo/school'

// A page for teachers: reachable by link, out of search (owner, 2027-01-02).
export const metadata: Metadata = { robots: NOINDEX }

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
