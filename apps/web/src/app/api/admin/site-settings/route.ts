import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, clientIp, UpdateSiteSettingsRequestSchema } from '@waims/types';
import { defaultSiteSettingsStore } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'admin-site-settings-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  if (!can(auth.user, 'admin.settings.manage')) {
    return NextResponse.json(
      { error: 'Forbidden: admin.settings.manage permission required' },
      { status: 403 }
    );
  }

  return NextResponse.json({ settings: defaultSiteSettingsStore.get() });
}

export async function PUT(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'admin-site-settings-put' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  if (!can(auth.user, 'admin.settings.manage')) {
    return NextResponse.json(
      { error: 'Forbidden: admin.settings.manage permission required' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = UpdateSiteSettingsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid site settings payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const settings = await defaultSiteSettingsStore.update(
    parsed.data,
    auth.user.id,
    clientIp(req)
  );
  return NextResponse.json({ settings });
}
