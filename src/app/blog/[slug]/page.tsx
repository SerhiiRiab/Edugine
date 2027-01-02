import { SITE_URL } from '@/lib/seo/school'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getAllBlogPostSlugs, getBlogPostBySlug, urlForImage } from '@/lib/sanity'
import { PortableText } from '@/components/sanity/portable-text'
import { SiteHeader } from '@/components/marketing/site-header'

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const slugs = await getAllBlogPostSlugs()
  return slugs.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getBlogPostBySlug(slug)

  if (!post) return { title: 'Post not found — EnGlobal' }

  const title = post.metaTitle || `${post.title} | EnGlobal Blog`
  const description = post.metaDescription || post.excerpt || undefined
  const url = `${SITE_URL}/blog/${post.slug}`
  const imageUrl = post.coverImage
    ? urlForImage(post.coverImage).width(1200).height(630).fit('crop').url()
    : `${SITE_URL}/og-englobal.jpg?v=2`

  return {
    title,
    description,
    keywords: post.keywords?.join(', '),
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      siteName: 'EnGlobal',
      title,
      description,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: post.coverImage?.alt ?? post.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  }
}

function formatDate(dateString: string | null) {
  if (!dateString) return null
  return new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  const post = await getBlogPostBySlug(slug)

  if (!post) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50/30">

      {/* Header */}
      <SiteHeader user={user} active="blog" sticky />

      <article className="max-w-3xl mx-auto px-6 py-14">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-slate-400 hover:text-violet-600 text-sm font-medium mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Blog
        </Link>

        {post.category && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-50 text-violet-600 border border-violet-100 mb-4">
            {post.category}
          </span>
        )}

        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-800 tracking-tight leading-tight">{post.title}</h1>

        {post.publishedAt && (
          <p className="text-slate-400 text-sm mt-3">{formatDate(post.publishedAt)}</p>
        )}

        {post.coverImage && (
          <div className="relative w-full aspect-video rounded-2xl overflow-hidden mt-8">
            <Image
              src={urlForImage(post.coverImage).width(1200).height(675).fit('crop').url()}
              alt={post.coverImage.alt ?? post.title}
              fill
              className="object-cover"
              sizes="(min-width: 768px) 768px, 100vw"
              priority
            />
          </div>
        )}

        {post.body && (
          <div className="mt-10">
            <PortableText value={post.body} />
          </div>
        )}
      </article>
    </div>
  )
}
