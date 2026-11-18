import { NextRequest, NextResponse } from 'next/server';
import { defaultEditLogStore, EditLogError } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const fromVersion = Number(req.nextUrl.searchParams.get('fromVersion'));
  const toVersion = Number(req.nextUrl.searchParams.get('toVersion'));
  if (!Number.isInteger(fromVersion) || !Number.isInteger(toVersion) || fromVersion < 1 || toVersion < 1) {
    return NextResponse.json(
      { error: 'fromVersion and toVersion must be positive integers' },
      { status: 400 }
    );
  }

  const { id: ticketId } = await context.params;
  try {
    const diff = defaultEditLogStore.diffVersions(ticketId, fromVersion, toVersion, {
      id: auth.user.id,
      name: auth.user.name,
      role: auth.user.role,
    });
    return NextResponse.json({ diff });
  } catch (err) {
    if (err instanceof EditLogError) {
      return NextResponse.json({ error: 'Version diff unavailable', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to compute version diff' }, { status: 500 });
  }
}
