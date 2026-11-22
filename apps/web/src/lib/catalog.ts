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
  aiAssistedPct?: number | null;
  aiDisclosureStatement?: string | null;
  hasAudio?: boolean;
  audioFormat?: 'ai' | 'human' | 'read_along' | 'summary';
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

/* ---------- P1-T09 book detail (GET /api/catalog/[slug]) ---------- */
export interface CatalogChapter {
  id: string;
  chapterNumber: number;
  title: string;
  abstract: string | null;
  pageCount: number;
  author: CatalogAuthor | null;
  isPreviewFree: boolean;
}
export interface CatalogDetail {
  item: CatalogItem & { isbn: string | null; doi: string | null; pageCount: number; keywords: string[]; hindiDescription: string | null; publishedAt: string };
  chapters: CatalogChapter[];
  authors: CatalogAuthor[];
  sampleDataActive: boolean;
}

/** 'missing' = API answered 404 for this slug; 'offline' = API not connected yet. */
export async function fetchBook(slug: string): Promise<{ state: 'ok'; data: CatalogDetail } | { state: 'missing' | 'offline' }> {
  if (!/^[a-z0-9][a-z0-9-]{0,159}$/i.test(slug)) return { state: 'missing' };
  const h = await headers();
  const host = h.get('host');
  if (!host) return { state: 'offline' };
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  try {
    const res = await fetch(`${proto}://${host}/api/catalog/${encodeURIComponent(slug)}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (res.status === 404) {
      // Distinguish "route not deployed" (HTML 404) from "book not found" (JSON 404)
      const isJson = (res.headers.get('content-type') || '').includes('application/json');
      return { state: isJson ? 'missing' : 'offline' };
    }
    if (!res.ok) return { state: 'offline' };
    const json = (await res.json()) as { success?: boolean } & Partial<CatalogDetail>;
    if (!json.success || !json.item) return { state: 'missing' };
    return { state: 'ok', data: { item: json.item, chapters: json.chapters ?? [], authors: json.authors ?? [], sampleDataActive: Boolean(json.sampleDataActive) } as CatalogDetail };
  } catch {
    return { state: 'offline' };
  }
}

/* ---------- Shared public JSON fetch (P1-T10+) ---------- */
export type Fetched<T> = { state: 'ok'; data: T } | { state: 'missing' | 'offline' };

/** GET a same-site public API. 'missing' = JSON 404; 'offline' = route not deployed / unreachable. */
export async function fetchPublic<T>(path: string): Promise<Fetched<T>> {
  const h = await headers();
  const host = h.get('host');
  if (!host || !path.startsWith('/api/')) return { state: 'offline' };
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  try {
    const res = await fetch(`${proto}://${host}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    if (res.status === 404) return { state: isJson ? 'missing' : 'offline' };
    if (!res.ok || !isJson) return { state: 'offline' };
    const json = (await res.json()) as { success?: boolean } & T;
    if (json.success === false) return { state: 'missing' };
    return { state: 'ok', data: json };
  } catch {
    return { state: 'offline' };
  }
}

export const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,159}$/i;
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
