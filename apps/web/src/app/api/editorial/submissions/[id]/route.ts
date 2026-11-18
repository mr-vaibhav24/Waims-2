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
        { success: false, error: 'Not found' },
        { status: 404 }
      );
    }

    // Security A01 (QC): deny by default; same 404 for missing and not-allowed
    if (!defaultEditorialStore.canView(submission, auth.user)) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    const decision = defaultEditorialStore.getDecision(id);

    return NextResponse.json({ success: true, submission, decision });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve submission' },
      { status: 500 }
    );
  }
}

