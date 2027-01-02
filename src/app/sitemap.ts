import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo/school'

// Only the school's own page (owner, 2027-01-02): the teacher pages —
// /teachers, Public Lessons and lesson pages, Teaching Lab, Blog — are
// noindex and left out; /start, /test, /login are noindex too.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL, lastModified: new Date(), changeFrequency: 'weekly', priority: 1.0 }]
}
