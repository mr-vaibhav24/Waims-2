import { NextRequest, NextResponse } from 'next/server';
import { defaultManuscriptUploadStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const manuscript = defaultManuscriptUploadStore.getForActor(id, {
    id: auth.user.id,
    role: auth.user.role,
  });
  if (!manuscript) {
    return NextResponse.json({ error: 'Manuscript upload not found' }, { status: 404 });
  }
  return NextResponse.json({ manuscript });
}
