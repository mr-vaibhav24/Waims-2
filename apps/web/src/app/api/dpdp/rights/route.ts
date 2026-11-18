import { NextRequest, NextResponse } from 'next/server';
import {
  DataPrincipalRightTypeSchema,
  checkRateLimit,
} from '@waims/types';
import {
  DataPrincipalRightsEngine,
} from '@waims/db';
import { requireUser } from '@/lib/api-auth';
import { z } from 'zod';

const g_dpdpRights = globalThis as unknown as { __waimsRightsEngine?: DataPrincipalRightsEngine };
const globalRightsEngine = (g_dpdpRights.__waimsRightsEngine ??= new DataPrincipalRightsEngine());

const SubmitRightRequestSchema = z.object({
  rightType: DataPrincipalRightTypeSchema,
  details: z.string().min(5),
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
    const { rightType, details } = parsed.data;

    const req = globalRightsEngine.submitRequest(userId, userEmail, rightType, details);

    if (rightType === 'access') {
      const fulfilled = globalRightsEngine.fulfillAccessRequest(req.id, {
        userId,
        name: auth.user.name,
        email: userEmail,
        role: auth.user.role,
        publishedBooks: [],
        readingTelemetryMinutes: 0,
      });
      return NextResponse.json(fulfilled);
    }

    if (rightType === 'erasure') {
      const fulfilled = globalRightsEngine.fulfillErasureRequest(req.id, () => {
        // Erasure callback executed by DPDP rights engine for signed-in user
      });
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

