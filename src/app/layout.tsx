import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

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

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Edugine',
  url: 'https://www.edugine.app',
  logo: 'https://www.edugine.app/edugine-network.svg',
  description: 'Live English lessons where every student takes part, and a map of each student’s English: what they know, what is still passive and what to learn next.',
}

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Edugine',
  url: 'https://www.edugine.app',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="antialiased">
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
