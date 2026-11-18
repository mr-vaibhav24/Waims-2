import { NextRequest, NextResponse } from 'next/server';
import {
  ConsentPurposeSchema,
  checkRateLimit,
  clientIp,
} from '@waims/types';
import {
  ConsentManager,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';
import { z } from 'zod';

const g_dpdpConsent = globalThis as unknown as { __waimsConsentManager?: ConsentManager };
const globalConsentManager = (g_dpdpConsent.__waimsConsentManager ??= new ConsentManager());

const RecordConsentSchema = z.object({
  purpose: ConsentPurposeSchema,
  consented: z.boolean(),
  parentalConsent: z.boolean().optional().default(false),
  noticeVersion: z.string().optional().default('v1.0-2026'),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'dpdp-consent' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const rawBody = await request.json();
    const parsed = RecordConsentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid consent parameters', details: parsed.error.format() }, { status: 400 });
    }

    const userId = auth.user.id;
    const { purpose, consented, parentalConsent, noticeVersion } = parsed.data;
    const ip = clientIp(request);

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/dpdp/consent/record', {
        user_id: userId,
        purpose,
        consented,
        ip,
        notice_version: noticeVersion,
        parental_consent: parentalConsent,
      }, 3000);
      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json(data);
      }
    } catch {
      // Local fallback
    }

    const record = globalConsentManager.recordConsent(userId, purpose, consented, ip, {
      noticeVersion,
      parentalConsent,
    });

    return NextResponse.json(record);
  } catch {
    return NextResponse.json({ error: 'Unable to record consent' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const requestedUserId = searchParams.get('userId')?.trim();
  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  const targetUserId = isStaff && requestedUserId ? requestedUserId : auth.user.id;

  const consents = globalConsentManager.getUserConsents(targetUserId);
  return NextResponse.json({ userId: targetUserId, consents });
}

