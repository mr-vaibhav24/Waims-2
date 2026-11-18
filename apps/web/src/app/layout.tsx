import type { Metadata } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';

// Fonts are downloaded at build time and self-hosted by Next.js (no requests to Google from users' browsers).
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const devanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400', '500', '600', '700'], variable: '--font-devanagari', display: 'swap' });

export const metadata: Metadata = {
  title: 'WAIMS 2.0 — World Academic Publishing & Book Launch Portal',
  description: 'Open source first academic publishing platform with AI gateway, Qrate review, and commerce.'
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
