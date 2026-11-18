import { NextRequest, NextResponse } from 'next/server';
import { defaultNominationsEngine } from '@waims/db';
import {
  AssignJurorRequestSchema,
  DeclareCoiRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/nominations/jury
 * action='assign' (Super Admin), action='coi' (Juror COI declaration), action='derive_winners' (Super Admin).
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'nominations-jury' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const ipAddress = clientIp(request);

    if (body?.action === 'coi') {
      const parsed = DeclareCoiRequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: 'Invalid COI payload', details: parsed.error.issues },
          { status: 400, headers: NO_STORE }
        );
      }
      const declaration = defaultNominationsEngine.declareConflictOfInterest(auth.user, parsed.data, {
        ipAddress
      });
      return NextResponse.json({ success: true, declaration }, { status: 200, headers: NO_STORE });
    }

    if (body?.action === 'derive_winners') {
      if (!body.categoryId || typeof body.categoryId !== 'string') {
        return NextResponse.json({ success: false, error: 'categoryId is required.' }, { status: 400, headers: NO_STORE });
      }
      const winners = defaultNominationsEngine.deriveWinners(
        auth.user,
        body.categoryId,
        typeof body.winnerCount === 'number' ? body.winnerCount : 1,
        { ipAddress }
      );
      return NextResponse.json({ success: true, winners }, { status: 200, headers: NO_STORE });
    }

    const parsed = AssignJurorRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid juror assignment payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }
    const juror = defaultNominationsEngine.assignJuror(auth.user, parsed.data, { ipAddress });
    return NextResponse.json({ success: true, juror }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
