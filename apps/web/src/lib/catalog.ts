import { headers } from 'next/headers';

/*
 * P1-T07 catalogue client. Mirrors the response of GET /api/catalog (types in @waims/types page-data,
 * delivered by the page-data-apis branch). Until that API is merged the page shows an honest
 * "being connected" state instead of invented books.
 */
export interface CatalogAuthor { id: string; name: string; title: string | null; institution: string | null }
export interface CatalogItem {
  id: string;
  slug: string;
  type: 'book' | 'article' | 'white_paper';
  title: string;
  subtitle: string | null;
  hindiTitle: string | null;
  description: string | null;
  stream: string | null;
  language: 'en' | 'hi' | 'bilingual';
  capacityPages: number | null;
  currentPages: number | null;
  coverUrl: string | null;
  status: 'published' | 'accepting_chapters' | 'pre_launch';
  isSample: boolean;
  authors: CatalogAuthor[];
  qrate: { overallGrade: string; overallScore: number } | null;
}
export interface CatalogResult {
  items: CatalogItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  filters: { streams: string[]; languages: Array<'en' | 'hi' | 'bilingual'> };
  sampleDataActive: boolean;
}

const ALLOWED = ['type', 'stream', 'language', 'status', 'sort', 'q', 'page'] as const;

/** Whitelisted query string for the API (never forwards arbitrary params). */
export function catalogQuery(sp: Record<string, string | string[] | undefined>): URLSearchParams {
  const out = new URLSearchParams();
  for (const k of ALLOWED) {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    if (s && s.length <= 200) out.set(k, s);
  }
  out.set('limit', '12');
  return out;
}

export async function fetchCatalog(query: URLSearchParams): Promise<{ connected: boolean; data: CatalogResult | null }> {
  const h = await headers();
  const host = h.get('host');
  if (!host) return { connected: false, data: null };
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  try {
    const res = await fetch(`${proto}://${host}/api/catalog?${query.toString()}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return { connected: false, data: null };
    if (!res.ok) return { connected: true, data: null };
    const json = (await res.json()) as { success?: boolean } & Partial<CatalogResult>;
    if (!json.success || !Array.isArray(json.items) || !json.pagination) return { connected: true, data: null };
    return {
      connected: true,
      data: {
        items: json.items,
        pagination: json.pagination,
        filters: json.filters ?? { streams: [], languages: [] },
        sampleDataActive: Boolean(json.sampleDataActive),
      },
    };
  } catch {
    return { connected: false, data: null };
  }
}
