import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, PatchEditorProfileSchema } from '@waims/types';
import { defaultEditorProfileStore, EditorProfileError } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { userId } = await context.params;
  const isManager =
    can(auth.user, 'editorial.profile.manage') || can(auth.user, 'admin.roles.manage');
  if (!isManager && auth.user.id !== userId) {
    return NextResponse.json({ error: 'Editor profile not found' }, { status: 404 });
  }

  const editor = defaultEditorProfileStore.getEditor(userId);
  if (!editor) {
    return NextResponse.json({ error: 'Editor profile not found' }, { status: 404 });
  }

  const dedicatedClients = defaultEditorProfileStore.listDedicatedClients(userId);
  return NextResponse.json({ editor, dedicatedClients });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'admin-editors-patch' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { userId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = PatchEditorProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid editor profile update' }, { status: 400 });
  }

  // Tier changes strictly require admin.roles.manage (super_admin)
  if (parsed.data.tier !== undefined && !can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json(
      { error: 'Forbidden: only admin.roles.manage may change editor tier' },
      { status: 403 }
    );
  }

  const isManager =
    can(auth.user, 'editorial.profile.manage') || can(auth.user, 'admin.roles.manage');
  const isSelf = auth.user.id === userId;
  if (!isManager && !isSelf) {
    return NextResponse.json({ error: 'Editor profile not found' }, { status: 404 });
  }

  // Self-edits are limited to availability status & leave dates
  if (isSelf && !isManager) {
    const disallowed =
      parsed.data.weeklyCapacityPoints !== undefined ||
      parsed.data.languages !== undefined ||
      parsed.data.streams !== undefined ||
      parsed.data.institutionId !== undefined ||
      parsed.data.displayName !== undefined;
    if (disallowed) {
      return NextResponse.json(
        { error: 'Forbidden: editors may only update their own availability status or leave dates' },
        { status: 403 }
      );
    }
  }

  try {
    const updated = await defaultEditorProfileStore.patchProfile(
      userId,
      parsed.data,
      auth.user.id
    );
    if (!updated) {
      return NextResponse.json({ error: 'Editor profile not found' }, { status: 404 });
    }
    return NextResponse.json({ editor: updated });
  } catch (err) {
    if (err instanceof EditorProfileError) {
      return NextResponse.json(
        { error: 'Editor profile constraint failed', code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: 'Failed to update editor profile' }, { status: 500 });
  }
}
