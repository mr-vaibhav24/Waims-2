import { NextRequest, NextResponse } from 'next/server';
import { defaultTeamBookSubmissionEngine } from '@waims/db';
import {
  RecordTeamBookDecisionRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'tb-sub-decision' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = RecordTeamBookDecisionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid decision payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const submission = await defaultTeamBookSubmissionEngine.recordWaimsDecision(
      auth.user,
      id,
      parsed.data,
      { ipAddress: clientIp(request) }
    );
    return NextResponse.json({ success: true, submission }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
