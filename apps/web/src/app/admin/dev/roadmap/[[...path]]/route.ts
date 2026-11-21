import path from 'node:path';
import { NextResponse } from 'next/server';
import { devRoadmapGuard, NO_STORE, repoRoot, serveFile } from '../../../../../lib/dev-roadmap';

/* /admin/dev/roadmap → roadmap/roadmap.html; /admin/dev/roadmap/data/<file>.js → roadmap data files only. */
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const denied = await devRoadmapGuard();
  if (denied) return denied;
  const root = repoRoot();
  if (!root) return new NextResponse('Roadmap files not found', { status: 404, headers: NO_STORE });
  const parts = (await ctx.params).path ?? [];
  const base = path.join(root, 'roadmap');
  if (parts.length === 0) return serveFile(base, 'roadmap.html', /^roadmap\.html$/);
  return serveFile(base, parts.join('/'), /^data\/[a-z0-9-]+\.js$/);
}
