import type { MetadataRoute } from 'next';
import { POLICIES } from '../content/policies';
import { SERVICES } from '../content/services';

/*
 * P1-T14 sitemap: public pages + policies + published catalogue items (from the catalogue API when
 * it is live; skipped silently otherwise so the sitemap never breaks).
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/books`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    ...['qrate', 'about', 'events', 'contact'].map((p) => ({ url: `${base}/${p}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.6 })),
    ...SERVICES.map((s) => ({ url: `${base}/services/${s.slug}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.7 })),
    ...POLICIES.map((p) => ({ url: `${base}/policies/${p.slug}`, lastModified: new Date(p.updated), changeFrequency: 'yearly' as const, priority: 0.3 })),
  ];
  try {
    const res = await fetch(`${base}/api/catalog?limit=50&sort=newest`, { signal: AbortSignal.timeout(5000) });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const json = (await res.json()) as { items?: Array<{ slug: string; isSample?: boolean; publishedAt?: string }> };
      for (const it of json.items ?? []) {
        if (it.isSample) continue; // never advertise sample data to search engines
        pages.push({ url: `${base}/books/${encodeURIComponent(it.slug)}`, lastModified: it.publishedAt ? new Date(it.publishedAt) : now, changeFrequency: 'weekly', priority: 0.8 });
      }
    }
  } catch {
    /* catalogue API not live yet */
  }
  return pages;
}
