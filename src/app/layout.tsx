import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { HtmlLang } from "@/components/seo/html-lang";
import { UK_PATH_SOURCE } from "@/lib/seo/page-lang";
import { SCHOOL_NAME } from "@/lib/copy/positioning";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.edugine.app'),
  title: 'Edugine — Live Interactive English Lessons',
  description: 'Live English lessons where every student takes part, and a map of each student’s English: what they know, what is still passive and what to learn next.',
  keywords: 'live English lessons, interactive lessons, English knowledge map, adaptive English test, speaking activities, small group lessons',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    url: 'https://www.edugine.app',
    siteName: 'Edugine',
    title: 'Edugine — Live Interactive English Lessons',
    description: 'Live English lessons where every student takes part, and a map of each student’s English: what they know, what is still passive and what to learn next.',
    images: [{ url: 'https://www.edugine.app/og-image.jpg', width: 1200, height: 630, alt: 'Edugine' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Edugine — Live Interactive English Lessons',
    description: 'Live English lessons where every student takes part, and a map of each student’s English: what they know, what is still passive and what to learn next.',
    images: ['https://www.edugine.app/og-image.jpg'],
  },
};

// Google's site name in results comes from WebSite (owner, 2026-12-19):
// students find the school, so EnGlobal, with the platform as alternateName.
const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SCHOOL_NAME,
  alternateName: 'Edugine',
  url: 'https://www.edugine.app',
  logo: 'https://www.edugine.app/apple-touch-icon.png',
  description: 'Live English lessons where every student takes part, and a map of each student’s English: what they know, what is still passive and what to learn next.',
}

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SCHOOL_NAME,
  alternateName: ['Edugine'],
  url: 'https://www.edugine.app',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        {/* <html lang> per page before first paint: student pages are Ukrainian */}
        <script
          dangerouslySetInnerHTML={{ __html: `try{if(new RegExp(${JSON.stringify(UK_PATH_SOURCE)}).test(location.pathname))document.documentElement.lang='uk'}catch(e){}` }}
        />
      </head>
      <body className="antialiased">
        <HtmlLang />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        {children}
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
