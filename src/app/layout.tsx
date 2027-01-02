import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { HtmlLang } from "@/components/seo/html-lang";
import { UK_PATH_SOURCE } from "@/lib/seo/page-lang";
import { SCHOOL_NAME } from "@/lib/copy/positioning";
import { SITE_URL, SITE_TITLE, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_OG_IMAGE } from "@/lib/seo/school";
import { ENGLOBAL_ICONS } from "@/components/brand/englobal-mark";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  icons: ENGLOBAL_ICONS,
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: SCHOOL_NAME,
    locale: 'uk_UA',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE.url],
  },
};

// Google's site name in results comes from WebSite: the school, EnGlobal
// (owner, 2027-01-02: EnGlobal is no longer named anywhere public).
const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'EducationalOrganization',
  name: SCHOOL_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/englobal-apple-icon.png`,
  description: SITE_DESCRIPTION,
  knowsLanguage: ['uk', 'en'],
}

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SCHOOL_NAME,
  url: SITE_URL,
  inLanguage: 'uk',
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
