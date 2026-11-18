import { NextRequest, NextResponse } from 'next/server';
import { defaultWhatsAppConsentStore } from '@waims/db';
import {
  UpdateWhatsAppConsentRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/notifications/whatsapp-consent
 * Returns the authenticated user's DPDP WhatsApp consent & quiet-hours state.
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'whatsapp-consent-read' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests.' },
      { status: 429, headers: NO_STORE }
    );
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const consent = defaultWhatsAppConsentStore.getConsent(auth.user.id);
    return NextResponse.json({ success: true, consent }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * PUT /api/notifications/whatsapp-consent
 * Records explicit DPDP opt-in (with E.164 phone + quiet hours) or opt-out for the signed-in user.
 */
export async function PUT(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'whatsapp-consent-write' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests.' },
      { status: 429, headers: NO_STORE }
    );
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = UpdateWhatsAppConsentRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid WhatsApp consent payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const consent = defaultWhatsAppConsentStore.updateConsent(auth.user.id, parsed.data, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, consent }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * DELETE /api/notifications/whatsapp-consent
 * Immediately withdraws WhatsApp opt-in consent (DPDP right to withdraw).
 */
export async function DELETE(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'whatsapp-consent-write' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests.' },
      { status: 429, headers: NO_STORE }
    );
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const consent = defaultWhatsAppConsentStore.withdrawConsent(auth.user.id, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, consent }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
