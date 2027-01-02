import { SITE_URL } from '@/lib/seo/school'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getTeachingLabArticleBySlug } from '@/lib/sanity'
import { PortableText } from '@/components/sanity/portable-text'
import { SiteHeader } from '@/components/marketing/site-header'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = await getTeachingLabArticleBySlug(slug)

  if (!article) return { title: 'Article not found — EnGlobal' }

  const title = article.metaTitle || `${article.title} | EnGlobal Teaching Lab`
  const description = article.metaDescription || article.excerpt || undefined
  const url = `${SITE_URL}/teaching-lab/articles/${article.slug}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      siteName: 'EnGlobal',
      title,
      description,
      images: [{ url: `${SITE_URL}/og-englobal.jpg?v=2`, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${SITE_URL}/og-englobal.jpg?v=2`],
    },
  }
}

export default async function TeachingLabArticlePage({ params }: Props) {
  const { slug } = await params
  const article = await getTeachingLabArticleBySlug(slug)

  if (!article) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50/30">

      {/* Header */}
      <SiteHeader user={user} active="teaching-lab" sticky />

      <article className="max-w-3xl mx-auto px-6 py-14">
        <Link href="/teaching-lab" className="inline-flex items-center gap-1.5 text-slate-400 hover:text-violet-600 text-sm font-medium mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Teaching Lab
        </Link>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-50 text-violet-600 border border-violet-100 mb-4">
          {article.section}
        </span>

        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-800 tracking-tight leading-tight">{article.title}</h1>

        {article.body && (
          <div className="mt-10">
            <PortableText value={article.body} />
          </div>
        )}
      </article>
    </div>
  )
}
