import type { MetadataRoute } from 'next';

/** P1-T14: allow the public site; keep panels, APIs and dev pages out of search engines. */
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/studio', '/api/', '/dev', '/download/', '/checkout', '/login', '/register', '/verify-2fa', '/forgot-password', '/notifications'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
