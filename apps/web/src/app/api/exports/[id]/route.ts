import { NextRequest, NextResponse } from 'next/server';
import { defaultExportEngine } from '@waims/db';
import { type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  const { id } = await params;

  try {
    const job = defaultExportEngine.getJob(id, userContext);
    if (!job) {
      return NextResponse.json({ error: 'Export job not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, job });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Access denied';
    const status = message.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? 'Not found' : 'Export request failed' }, { status: status === 403 ? 404 : status });
  }
}

