import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { can } from '@waims/types';
import { getPanelAccess } from '../components/panel/guard';

/*
 * P0-T12: the roadmap + design system pages and their small API, served by the main app on :3000
 * (replaces the separate roadmap server on :4321). Super Admin only, and local/dev only: these read and
 * write files in the repository, which a production server must never do (production uses GitHub, P0-T11).
 */
export function repoRoot(): string | null {
  for (const c of [process.cwd(), path.join(process.cwd(), '..'), path.join(process.cwd(), '..', '..')]) {
    if (existsSync(path.join(c, 'roadmap', 'roadmap.html'))) return path.resolve(c);
  }
  return null;
}

/** Returns a response to send instead (404/403), or null when access is allowed. */
export async function devRoadmapGuard(): Promise<NextResponse | null> {
  if (process.env.NODE_ENV === 'production') return new NextResponse('Not found', { status: 404 });
  const a = await getPanelAccess();
  if (a.redirectTo || !can({ id: a.user.id, role: a.user.role }, 'admin.roles.manage')) return new NextResponse('Not found', { status: 404 });
  return null;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
};
export const NO_STORE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

/** Serve one file from `base`, only if it stays inside `base` and matches `allow`. */
export async function serveFile(base: string, rel: string, allow: RegExp): Promise<NextResponse> {
  const clean = rel.replace(/^\/+/, '');
  const full = path.normalize(path.join(base, clean));
  if (!full.startsWith(base + path.sep) || !allow.test(clean.replace(/\\/g, '/')) || !existsSync(full)) {
    return new NextResponse('Not found', { status: 404, headers: NO_STORE });
  }
  const body = await readFile(full);
  return new NextResponse(body, { status: 200, headers: { ...NO_STORE, 'Content-Type': TYPES[path.extname(full)] ?? 'application/octet-stream' } });
}
