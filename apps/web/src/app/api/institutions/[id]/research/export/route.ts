import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const format = url.searchParams.get('format') || 'csv';

    if (format === 'json') {
      const pubs = defaultScreenApisStore.getInstitutionPublications(id);
      return NextResponse.json({ ok: true, institutionId: id, publications: pubs });
    }

    const csvData = defaultScreenApisStore.getInstitutionResearchExport(id);
    return new NextResponse(csvData, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="research_report_naac_criterion3_${id}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to generate research export' }, { status: 500 });
  }
}
