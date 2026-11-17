import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialStore } from '@waims/db';
import { AssignReviewerRequestSchema, can } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const isAdmin =
      auth.user.role === 'admin' ||
      auth.user.role === 'super_admin' ||
      can(auth.user, 'admin.roles.manage');

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: only editorial leads and admins can assign reviewers' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json();

    const parsed = AssignReviewerRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid assignment payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const updated = await defaultEditorialStore.assignReviewer(
      id,
      { id: parsed.data.reviewerId, name: parsed.data.reviewerName },
      { id: auth.user.id, name: auth.user.name || auth.user.email },
      parsed.data.dueDate
    );

    return NextResponse.json({ success: true, submission: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to assign reviewer' },
      { status: 500 }
    );
  }
}

