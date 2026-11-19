import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const metrics = defaultScreenApisStore.getInstitutionResearchMetrics(id);
    return NextResponse.json({ ok: true, metrics });
  } catch {
    return NextResponse.json({ error: 'Failed to retrieve research metrics' }, { status: 500 });
  }
}
