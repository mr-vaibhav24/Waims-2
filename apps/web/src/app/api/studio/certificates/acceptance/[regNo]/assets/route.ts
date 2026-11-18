import { NextRequest, NextResponse } from 'next/server';
import {
  defaultAcceptanceCertificateStore,
  renderAcceptanceShareCards,
} from '@waims/db';
import { requireUser } from '../../../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ regNo: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { regNo } = await context.params;
  const cert = defaultAcceptanceCertificateStore.getForActor(regNo, {
    id: auth.user.id,
    role: auth.user.role,
  });
  if (!cert) {
    return NextResponse.json({ error: 'Acceptance certificate not found' }, { status: 404 });
  }

  const assets = renderAcceptanceShareCards(cert);
  return NextResponse.json({
    registrationNumber: cert.registrationNumber,
    verifyUrl: cert.verifyUrl,
    qrPayload: cert.qrPayload,
    assets,
  });
}
