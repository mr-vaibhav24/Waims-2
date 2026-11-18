import { NextRequest, NextResponse } from 'next/server';
import { defaultAudioStore } from '@waims/db';
import { checkRateLimit, type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'audio-job-status' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const job = defaultAudioStore.getJob(id);
  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!job || (!isStaff && job.userId !== auth.user.id)) {
    return NextResponse.json({ error: 'Audio job not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, job });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const existing = defaultAudioStore.getJob(id);
  const isStaff = sessionUser.role === 'admin' || sessionUser.role === 'super_admin';
  if (!existing || (!isStaff && existing.userId !== sessionUser.id)) {
    return NextResponse.json({ error: 'Audio job not found' }, { status: 404 });
  }

  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  try {
    const job = await defaultAudioStore.cancelJob(id, userContext);
    return NextResponse.json({ success: true, job });
  } catch {
    return NextResponse.json({ error: 'Unable to cancel audio job' }, { status: 400 });
  }
}
