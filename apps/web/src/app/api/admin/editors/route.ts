import { NextRequest, NextResponse } from 'next/server';
import {
  can,
  checkRateLimit,
  EditorAvailabilityStatusSchema,
  EditorTierSchema,
  UpsertEditorProfileSchema,
} from '@waims/types';
import { defaultEditorProfileStore, EditorProfileError } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.profile.manage') && !can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const tierRaw = sp.get('tier');
  const statusRaw = sp.get('status');
  const language = sp.get('language') ?? undefined;
  const stream = sp.get('stream') ?? undefined;
  const availableOnly = sp.get('availableOnly') === '1' || sp.get('availableOnly') === 'true';

  const tier = tierRaw && EditorTierSchema.safeParse(tierRaw).success
    ? EditorTierSchema.parse(tierRaw)
    : undefined;
  const status = statusRaw && EditorAvailabilityStatusSchema.safeParse(statusRaw).success
    ? EditorAvailabilityStatusSchema.parse(statusRaw)
    : undefined;

  const editors = defaultEditorProfileStore.listEditors({
    tier,
    status,
    language,
    stream,
    availableOnly,
  });
  const dedicatedClients = defaultEditorProfileStore.listDedicatedClients();

  return NextResponse.json({ editors, dedicatedClients });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'admin-editors-post' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  // Assigning or creating editor tiers strictly requires admin.roles.manage (P2-T22 A01 rule)
  if (!can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json(
      { error: 'Forbidden: admin.roles.manage required to assign editor tiers' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = UpsertEditorProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid editor profile payload' }, { status: 400 });
  }

  try {
    const editor = await defaultEditorProfileStore.upsertProfile(parsed.data, auth.user.id);
    return NextResponse.json({ editor }, { status: 201 });
  } catch (err) {
    if (err instanceof EditorProfileError) {
      return NextResponse.json(
        { error: 'Editor profile constraint failed', code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: 'Failed to save editor profile' }, { status: 500 });
  }
}
