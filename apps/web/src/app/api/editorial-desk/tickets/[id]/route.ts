import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const ticket = defaultEditorialDeskEngine.getTicketForActor(id, {
    id: auth.user.id,
    role: auth.user.role,
  });
  if (!ticket) {
    return NextResponse.json({ error: 'Editorial ticket not found' }, { status: 404 });
  }
  return NextResponse.json({ ticket });
}
