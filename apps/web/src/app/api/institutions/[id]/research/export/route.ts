import { NextResponse, type NextRequest } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

type Params = Promise<{ id: string }>;

export async function GET(req: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  if (!id) return NextResponse.json({ error: 'Missing institution ID' }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const formatParam = searchParams.get('format') || 'general';
  const format = (['naac', 'nirf', 'general'].includes(formatParam) ? formatParam : 'general') as 'naac' | 'nirf' | 'general';

  const csv = defaultScreenApisStore.getInstitutionResearchCsv(id, format);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="institution-${id}-research-${format}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
