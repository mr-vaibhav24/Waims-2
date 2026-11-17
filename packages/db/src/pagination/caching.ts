import crypto from 'node:crypto';
import type { BookTemplateSettings, ChapterInput, PaginationManifest } from '@waims/types';

interface CacheEntry {
  hash: string;
  manifest: PaginationManifest;
  cachedAt: number;
}

const RENDER_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour

export function computeContentSettingsHash(
  bookId: string,
  templateId: string,
  chapters: ChapterInput[],
  settings: BookTemplateSettings
): string {
  const contentPayload = {
    bookId,
    templateId,
    chapters: chapters.map((c) => ({ id: c.id, title: c.title, html: c.html, fn: c.footnotes })),
    settings,
  };

  return crypto
    .createHash('sha256')
    .update(JSON.stringify(contentPayload))
    .digest('hex');
}

export function getOrComputeCachedRender(
  hash: string,
  manifestToStore?: PaginationManifest
): PaginationManifest | null {
  if (manifestToStore) {
    RENDER_CACHE.set(hash, {
      hash,
      manifest: manifestToStore,
      cachedAt: Date.now(),
    });
    return manifestToStore;
  }

  const entry = RENDER_CACHE.get(hash);
  if (!entry) return null;

  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    RENDER_CACHE.delete(hash);
    return null;
  }

  return entry.manifest;
}

export function invalidateBookRenderCache(bookId?: string): void {
  if (!bookId) {
    RENDER_CACHE.clear();
    return;
  }
  for (const [key, entry] of RENDER_CACHE.entries()) {
    if (entry.manifest.bookId === bookId) {
      RENDER_CACHE.delete(key);
    }
  }
}

export function getRenderCacheSize(): number {
  return RENDER_CACHE.size;
}
