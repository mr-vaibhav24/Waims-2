import { NextResponse, type NextRequest } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

type Params = Promise<{ id: string }>;

export async function GET(req: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  if (!id) return NextResponse.json({ error: 'Missing institution ID' }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const department = searchParams.get('department') || undefined;
  const yearParam = searchParams.get('year');
  const year = yearParam ? parseInt(yearParam, 10) : undefined;
  const type = searchParams.get('type') || undefined;

  const data = defaultScreenApisStore.getInstitutionResearch(id, {
    department,
    year: Number.isNaN(year) ? undefined : year,
    type,
  });

  return NextResponse.json(data);
}
