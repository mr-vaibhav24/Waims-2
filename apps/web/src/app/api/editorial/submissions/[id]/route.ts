import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialStore } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const { id } = await params;
    const submission = defaultEditorialStore.getSubmission(id);

    if (!submission) {
      return NextResponse.json(
        { success: false, error: `Submission '${id}' not found` },
        { status: 404 }
      );
    }

    // Security A01: proofreaders only see their assigned submissions
    if (auth.user.role === 'proofreader' && submission.assignedReviewerId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: you are not assigned to review this submission' },
        { status: 403 }
      );
    }

    // Authors only see their own submissions
    if (auth.user.role === 'author' && submission.authorId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: you do not own this submission' },
        { status: 403 }
      );
    }

    const decision = defaultEditorialStore.getDecision(id);

    return NextResponse.json({ success: true, submission, decision });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to retrieve submission' },
      { status: 500 }
    );
  }
}

