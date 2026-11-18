import { NextRequest, NextResponse } from 'next/server';
import { defaultNominationsEngine } from '@waims/db';
import {
  CreateNominationCategoryRequestSchema,
  RegisterNomineeRequestSchema,
  checkRateLimit,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/nominations?eventId=&categoryId=&minQrate=&stream=&topic=
 * Admin or assigned juror nominee search (A01 category isolation).
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'nominations-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const minQrateRaw = searchParams.get('minQrate');
    const maxQrateRaw = searchParams.get('maxQrate');
    const nominations = defaultNominationsEngine.searchNominations(auth.user, {
      eventId: searchParams.get('eventId') || undefined,
      categoryId: searchParams.get('categoryId') || undefined,
      minQrate: minQrateRaw ? Number(minQrateRaw) : undefined,
      maxQrate: maxQrateRaw ? Number(maxQrateRaw) : undefined,
      stream: searchParams.get('stream') || undefined,
      topic: searchParams.get('topic') || undefined,
      publishedAfter: searchParams.get('publishedAfter') || undefined,
      publishedBefore: searchParams.get('publishedBefore') || undefined
    });
    return NextResponse.json({ success: true, nominations }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * POST /api/nominations
 * Supports { kind: 'category', ... } (Super Admin) or { kind: 'candidate', ... } (Admin/Super Admin).
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'nominations-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    if (body?.kind === 'category') {
      const parsed = CreateNominationCategoryRequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: 'Invalid category payload', details: parsed.error.issues },
          { status: 400, headers: NO_STORE }
        );
      }
      const category = defaultNominationsEngine.createCategory(auth.user, parsed.data);
      return NextResponse.json({ success: true, category }, { status: 201, headers: NO_STORE });
    }

    const parsed = RegisterNomineeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid nominee payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }
    const nomination = defaultNominationsEngine.registerCandidate(auth.user, parsed.data);
    return NextResponse.json({ success: true, nomination }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
