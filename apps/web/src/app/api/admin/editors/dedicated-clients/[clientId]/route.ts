import { NextRequest, NextResponse } from 'next/server';
import { AssignDedicatedClientSchema, can, checkRateLimit } from '@waims/types';
import { defaultEditorProfileStore, EditorProfileError } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const rate = checkRateLimit(req, {
    limit: 30,
    windowMs: 60_000,
    bucket: 'admin-dedicated-client-put',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.profile.manage') && !can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = AssignDedicatedClientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid dedicated client payload' }, { status: 400 });
  }

  const { clientId } = await context.params;
  try {
    const mapping = await defaultEditorProfileStore.setDedicatedClient(
      clientId,
      parsed.data,
      auth.user.id
    );
    return NextResponse.json({ mapping });
  } catch (err) {
    if (err instanceof EditorProfileError) {
      return NextResponse.json(
        { error: 'Dedicated client mapping failed', code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: 'Failed to assign dedicated client' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.profile.manage') && !can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { clientId } = await context.params;
  const removed = await defaultEditorProfileStore.removeDedicatedClient(clientId, auth.user.id);
  if (!removed) {
    return NextResponse.json({ error: 'Dedicated client mapping not found' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, clientId });
}
