import { NextRequest, NextResponse } from 'next/server';
import { defaultTeamBookEngine } from '@waims/db';
import {
  CreateTeamBookRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/teams/books
 * Lists team books visible to the signed-in user (scoped by A01 chapter assignment or institution admin role).
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'team-books-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const institutionId = searchParams.get('institutionId') || undefined;
    const books = defaultTeamBookEngine.listTeamBooks(auth.user, institutionId);
    return NextResponse.json({ success: true, books }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * POST /api/teams/books
 * Creates a team book with N chapter projects (verified institution admin only).
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'team-books-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateTeamBookRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid team book payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const book = await defaultTeamBookEngine.createTeamBook(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, book }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
