import { NextRequest, NextResponse } from 'next/server';
import { defaultTeamBookSubmissionEngine } from '@waims/db';
import {
  SubmitTeamBookRequestSchema,
  TeamBookSubmissionStatusSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'tb-sub-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const institutionId = searchParams.get('institutionId') || undefined;
    const statusParam = searchParams.get('status');
    const parsedStatus = statusParam ? TeamBookSubmissionStatusSchema.safeParse(statusParam) : null;
    if (parsedStatus && !parsedStatus.success) {
      return NextResponse.json({ success: false, error: 'Invalid status filter.' }, { status: 400, headers: NO_STORE });
    }

    const submissions = defaultTeamBookSubmissionEngine.listSubmissions(auth.user, {
      institutionId,
      status: parsedStatus?.success ? parsedStatus.data : undefined
    });
    return NextResponse.json({ success: true, submissions }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 15, windowMs: 60_000, bucket: 'tb-sub-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = SubmitTeamBookRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid team book submission payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const submission = await defaultTeamBookSubmissionEngine.submitTeamBook(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, submission }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
