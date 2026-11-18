import { NextRequest, NextResponse } from 'next/server';
import { toSafeErrorResponse } from '@waims/types';
import { defaultLinkedInPostEngine } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    const svg = defaultLinkedInPostEngine.getShareCardSvg(
      { id: auth.user.id, role: auth.user.role, name: auth.user.name },
      id
    );

    return new NextResponse(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300'
      }
    });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
