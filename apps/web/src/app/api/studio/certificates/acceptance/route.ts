import { NextRequest, NextResponse } from 'next/server';
import { defaultAcceptanceCertificateStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const certificates = defaultAcceptanceCertificateStore.listForAuthor({
    id: auth.user.id,
    role: auth.user.role,
  });
  return NextResponse.json({ certificates });
}
