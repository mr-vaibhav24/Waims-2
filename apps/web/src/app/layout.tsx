import type { Metadata } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';

// Fonts are downloaded at build time and self-hosted by Next.js (no requests to Google from users' browsers).
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const devanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400', '500', '600', '700'], variable: '--font-devanagari', display: 'swap' });

// P1-T14 SEO defaults. Pages add their own title/description; the template adds the brand.
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const SITE_DESC = 'Write, review and launch books, articles and research with WAIMS: AI-assisted editorial review, the WAIMS Qrate, flip-book reading with audio, ISBN/DOI and launch events.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'WAIMS 2.0 — Book & Article Launch and Publishing Portal', template: '%s · WAIMS 2.0' },
  description: SITE_DESC,
  applicationName: 'WAIMS 2.0',
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: 'WAIMS 2.0', locale: 'en_IN', title: 'WAIMS 2.0', description: SITE_DESC, url: '/' },
  twitter: { card: 'summary_large_image', title: 'WAIMS 2.0', description: SITE_DESC },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: browser extensions add attributes to <html> before React loads
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${devanagari.variable}`}>
      <body className="antialiased bg-canvas text-ink">
        {children}
      </body>
    </html>
  );
}
