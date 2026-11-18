import { NextRequest, NextResponse } from 'next/server';
import { can, EditorialWorkTypeSchema } from '@waims/types';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.assign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const workTypeRaw = sp.get('workType');
  const workType =
    workTypeRaw && EditorialWorkTypeSchema.safeParse(workTypeRaw).success
      ? EditorialWorkTypeSchema.parse(workTypeRaw)
      : undefined;

  const columns = defaultEditorialDeskEngine.getBoard({
    editorId: sp.get('editorId') ?? undefined,
    workType,
    clientId: sp.get('clientId') ?? undefined,
    overdueOnly: sp.get('overdue') === '1' || sp.get('overdue') === 'true',
    search: sp.get('q') ?? undefined,
  });

  return NextResponse.json({ columns });
}
