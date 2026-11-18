import type { Metadata } from 'next';
import './globals.css';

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
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased bg-[#F6F6F7] text-[#303030]">
        {children}
      </body>
    </html>
  );
}

