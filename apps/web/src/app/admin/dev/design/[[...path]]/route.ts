import path from 'node:path';
import { NextResponse } from 'next/server';
import { devRoadmapGuard, NO_STORE, repoRoot, serveFile } from '../../../../../lib/dev-roadmap';

/* /admin/dev/design → design-system/index.html (style guide); its CSS/JS/images by name. */
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const denied = await devRoadmapGuard();
  if (denied) return denied;
  const root = repoRoot();
  if (!root) return new NextResponse('Design system not found', { status: 404, headers: NO_STORE });
  const parts = (await ctx.params).path ?? [];
  const base = path.join(root, 'design-system');
  if (parts.length === 0) return serveFile(base, 'index.html', /^index\.html$/);
  return serveFile(base, parts.join('/'), /^[a-z0-9._/-]+\.(css|js|svg|png|woff2|html)$/i);
}
