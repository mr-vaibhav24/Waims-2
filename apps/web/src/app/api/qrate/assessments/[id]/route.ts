import { NextRequest, NextResponse } from 'next/server';
import { defaultQrateStore, defaultQrateEvaluator } from '@waims/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let card = defaultQrateStore.getAssessment(id);

    if (!card) {
      // Auto-evaluate demo manuscript if not found
      card = defaultQrateEvaluator.evaluateManuscript(
        id,
        'Foundations of Climate Econometrics & Grid Resiliency',
        `
          Author: Dr. Ananya Sen
          Department of Economics, Indian Institute of Science

          This monograph develops empirical econometrics for estimating renewable transition costs.
          We analyze solar microgrid telemetry across 24 rural districts in South Asia.
          All household surveys complied with ethical human research protocols.
          Decarbonization models show a 42% reduction in lifecycle emissions under localized battery storage.
        `
      );
      defaultQrateStore.saveAssessment(card);
    }

    return NextResponse.json({ success: true, card });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to retrieve assessment', details: error.message },
      { status: 500 }
    );
  }
}
