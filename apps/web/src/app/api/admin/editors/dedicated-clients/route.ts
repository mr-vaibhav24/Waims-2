import { NextRequest, NextResponse } from 'next/server';
import { can } from '@waims/types';
import { defaultEditorProfileStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.profile.manage') && !can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    mappings: defaultEditorProfileStore.listDedicatedClients(),
  });
}
