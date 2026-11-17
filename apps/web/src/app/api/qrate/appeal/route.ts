import { NextRequest, NextResponse } from 'next/server';
import { defaultQrateStore, logAuditEvent } from '@waims/db';
import { can, QrateAppealRequestSchema } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  try {
    // 1. Session authentication required
    const auth = requireUser(req);
    if ('response' in auth) {
      return auth.response;
    }

    const body = await req.json();
    const parsed = QrateAppealRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid appeal request', details: parsed.error.errors },
        { status: 400 }
      );
    }

    // 2. Derive authorId from active session, not client body
    const sessionAuthorId = auth.user.id;

    // 3. Verify assessment exists
    const card = defaultQrateStore.getAssessment(parsed.data.assessmentId);
    if (!card) {
      return NextResponse.json(
        { error: `Assessment '${parsed.data.assessmentId}' not found` },
        { status: 404 }
      );
    }

    // 4. Author can only appeal their own assessment (unless admin)
    const isAdmin =
      can(auth.user, 'qrate.override') ||
      can(auth.user, 'admin.settings.manage') ||
      auth.user.role === 'admin' ||
      auth.user.role === 'super_admin';

    if (card.authorId && card.authorId !== sessionAuthorId && !isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden: authors may only appeal assessments for their own manuscripts' },
        { status: 403 }
      );
    }

    const result = defaultQrateStore.submitAppeal({
      ...parsed.data,
      authorId: sessionAuthorId,
    });

    // 5. Append immutable audit event
    await logAuditEvent({
      userId: auth.user.id,
      action: 'editorial_decision',
      resourceType: 'qrate_appeal',
      resourceId: parsed.data.assessmentId,
      details: {
        appealId: result.appealId,
        authorId: sessionAuthorId,
        disputedDimensions: parsed.data.disputedDimensions,
      },
    });

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Appeal submission failed', details: error.message },
      { status: 400 }
    );
  }
}
