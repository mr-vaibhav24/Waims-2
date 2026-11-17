import { NextRequest, NextResponse } from 'next/server';
import { defaultQrateStore, defaultAuthEngine } from '@waims/db';
import { can } from '@waims/types';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const card = defaultQrateStore.getAssessment(id);

    // QC Fix: Fail closed with 404 when not found; no fictional demo data
    if (!card) {
      return NextResponse.json(
        { error: `Qrate assessment '${id}' not found` },
        { status: 404 }
      );
    }

    // If assessment is in draft state, restrict visibility to author, assessor, or admin
    if (card.status === 'ai_draft' || card.status === 'under_review') {
      const token = req.cookies.get('waims_session')?.value;
      const validated = token ? defaultAuthEngine.validateSession(token) : null;

      if (!validated) {
        return NextResponse.json(
          { error: 'Unauthorized: draft assessments require authentication' },
          { status: 401 }
        );
      }

      const user = validated.user;
      const isAuthor = card.authorId ? card.authorId === user.id : false;
      const isAssessor = can(user, 'qrate.assess');
      const isAdmin =
        can(user, 'qrate.override') ||
        can(user, 'admin.settings.manage') ||
        user.role === 'admin' ||
        user.role === 'super_admin';

      if (!isAuthor && !isAssessor && !isAdmin) {
        return NextResponse.json(
          { error: 'Forbidden: draft assessments are restricted to author and editorial staff' },
          { status: 403 }
        );
      }
    }

    return NextResponse.json({ success: true, card });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to retrieve assessment', details: error.message },
      { status: 500 }
    );
  }
}
