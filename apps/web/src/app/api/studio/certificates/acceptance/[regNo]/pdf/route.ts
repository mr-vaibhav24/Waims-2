import { NextRequest, NextResponse } from 'next/server';
import {
  defaultAcceptanceCertificateStore,
  renderAcceptanceCertificatePdf,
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

  const pdfBuffer = renderAcceptanceCertificatePdf(cert);
  const safeName = cert.registrationNumber.replace(/[^A-Z0-9-]/gi, '');
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeName}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
