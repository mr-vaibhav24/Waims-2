import { NextRequest, NextResponse } from 'next/server';
import {
  DataPrincipalRightTypeSchema,
  checkRateLimit,
} from '@waims/types';
import {
  defaultDataPrincipalRightsEngine as globalRightsEngine,
} from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';
import { z } from 'zod';

const SubmitRightRequestSchema = z.object({
  rightType: DataPrincipalRightTypeSchema,
  details: z.string().min(5),
  corrections: z
    .object({
      name: z.string().optional(),
      affiliation: z.string().optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'dpdp-rights' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const rawBody = await request.json();
    const parsed = SubmitRightRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const userId = auth.user.id;
    const userEmail = auth.user.email;
    const { rightType, details, corrections } = parsed.data;

    const req = globalRightsEngine.submitRequest(userId, userEmail, rightType, details);

    if (rightType === 'access') {
      const fulfilled = globalRightsEngine.fulfillAccessRequest(req.id);
      return NextResponse.json(fulfilled);
    }

    if (rightType === 'correction' && corrections) {
      const fulfilled = globalRightsEngine.fulfillCorrectionRequest(req.id, corrections);
      return NextResponse.json(fulfilled);
    }

    if (rightType === 'erasure') {
      const fulfilled = globalRightsEngine.fulfillErasureRequest(req.id);
      return NextResponse.json(fulfilled);
    }

    return NextResponse.json(req);
  } catch {
    return NextResponse.json({ error: 'Unable to process data principal right request' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const requestedUserId = searchParams.get('userId')?.trim();
  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  const targetUserId = isStaff && requestedUserId ? requestedUserId : auth.user.id;

  const requests = globalRightsEngine.listUserRequests(targetUserId);
  return NextResponse.json({ userId: targetUserId, requests });
}

