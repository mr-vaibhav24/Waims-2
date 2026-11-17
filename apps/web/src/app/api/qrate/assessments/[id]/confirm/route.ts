import { NextRequest, NextResponse } from 'next/server';
import { defaultQrateStore, logAuditEvent } from '@waims/db';
import { can } from '@waims/types';
import { z } from 'zod';
import { requireUser } from '@/lib/api-auth';

const ConfirmPayloadSchema = z.object({
  dimensionOverrides: z.array(
    z.object({
      dimension: z.string(),
      overrideScore: z.number().min(0).max(100).optional(),
      isNa: z.boolean().optional(),
      notes: z.string().optional(),
    })
  ).default([]),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Session authentication required
    const auth = requireUser(req);
    if ('response' in auth) {
      return auth.response;
    }

    // 2. Assessor RBAC: user must have 'qrate.assess' permission
    if (!can(auth.user, 'qrate.assess')) {
      return NextResponse.json(
        { error: 'Forbidden: you lack permission to assess Qrate manuscripts' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json();

    const parsed = ConfirmPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid confirmation payload', details: parsed.error.errors },
        { status: 400 }
      );
    }

    // 3. Score override RBAC: overriding numeric scores requires 'qrate.override' permission
    const hasScoreOverride = parsed.data.dimensionOverrides.some(
      (o) => o.overrideScore !== undefined
    );
    if (hasScoreOverride && !can(auth.user, 'qrate.override')) {
      return NextResponse.json(
        {
          error:
            'Forbidden: only editorial leads and administrators may override Qrate dimension scores',
        },
        { status: 403 }
      );
    }

    // 4. Assessor ID and Name must come exclusively from active session, not client body
    const assessorId = auth.user.id;
    const assessorName = auth.user.name || auth.user.email;

    const updated = defaultQrateStore.confirmAssessment(
      id,
      assessorId,
      assessorName,
      parsed.data.dimensionOverrides
    );

    // 5. Append immutable audit event
    await logAuditEvent({
      userId: auth.user.id,
      action: 'qrate_override',
      resourceType: 'qrate_assessment',
      resourceId: id,
      details: {
        assessorId,
        assessorName,
        overrides: parsed.data.dimensionOverrides,
        newOverallScore: updated.overallScore,
        gradeBand: updated.gradeBand,
      },
    });

    return NextResponse.json({ success: true, card: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Assessment confirmation failed', details: error.message },
      { status: 400 }
    );
  }
}
