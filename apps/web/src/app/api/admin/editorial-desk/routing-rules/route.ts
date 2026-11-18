import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, RoutingRuleSchema } from '@waims/types';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.assign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({ rules: defaultEditorialDeskEngine.listRoutingRules() });
}

export async function PUT(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'editorial-routing-put' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.assign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = RoutingRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid routing rule payload' }, { status: 400 });
  }

  const rule = await defaultEditorialDeskEngine.upsertRoutingRule(parsed.data, auth.user.id);
  return NextResponse.json({ rule });
}
