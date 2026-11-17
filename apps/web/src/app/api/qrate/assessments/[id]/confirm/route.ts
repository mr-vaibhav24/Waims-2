import { NextRequest, NextResponse } from 'next/server';
import { defaultQrateStore } from '@waims/db';
import { z } from 'zod';

const ConfirmPayloadSchema = z.object({
  assessorId: z.string().default('assessor-editorial-lead'),
  assessorName: z.string().default('Senior Editorial Assessor'),
  dimensionOverrides: z.array(
    z.object({
      dimension: z.string(),
      overrideScore: z.number().min(0).max(100).optional(),
      isNa: z.boolean().optional(),
      notes: z.string().optional(),
    })
  ),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const parsed = ConfirmPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid confirmation payload', details: parsed.error.errors },
        { status: 400 }
      );
    }

    const updated = defaultQrateStore.confirmAssessment(
      id,
      parsed.data.assessorId,
      parsed.data.assessorName,
      parsed.data.dimensionOverrides
    );

    return NextResponse.json({ success: true, card: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Assessment confirmation failed', details: error.message },
      { status: 400 }
    );
  }
}
