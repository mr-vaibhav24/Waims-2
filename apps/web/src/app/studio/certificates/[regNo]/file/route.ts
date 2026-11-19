import { NextResponse } from 'next/server';
import { defaultAcceptanceCertificateStore, renderAcceptanceCertificatePdf, renderAcceptanceShareCards } from '@waims/db';
import { getStudioAccess } from '../../../../../components/studio/guard';

/* Certificate files for the signed-in author (or staff): PDF and share images. 404 for everyone else. */
export const dynamic = 'force-dynamic';
const KINDS = { pdf: 'pdf', linkedin: 'linkedinSvg', instagram: 'instagramSvg', seal: 'coverSealSvg' } as const;

export async function GET(req: Request, { params }: { params: Promise<{ regNo: string }> }) {
  const a = await getStudioAccess();
  if (a.redirectTo) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { regNo } = await params;
  const kind = new URL(req.url).searchParams.get('kind') as keyof typeof KINDS | null;
  if (!/^WAIMS-\d{4}-[A-Z]{2}-[0-9A-Z]{10}$/i.test(regNo) || !kind || !(kind in KINDS)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const cert = defaultAcceptanceCertificateStore.listForAuthor({ id: a.user.id, role: String(a.user.role) }).find((c) => c.registrationNumber === regNo.toUpperCase());
  if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const name = `${cert.registrationNumber}-${kind}`;
  if (kind === 'pdf') {
    return new NextResponse(new Uint8Array(renderAcceptanceCertificatePdf(cert)), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${name}.pdf"`, 'Cache-Control': 'private, no-store' } });
  }
  const svg = renderAcceptanceShareCards(cert)[KINDS[kind]];
  return new NextResponse(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.svg"`, 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } });
}
