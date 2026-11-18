import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialStore } from '@waims/db';
import { ResubmitRequestSchema } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(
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

    // Only the author can resubmit
    if (submission.authorId !== auth.user.id) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = ResubmitRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid resubmission payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const updated = await defaultEditorialStore.resubmit(
      id,
      { id: auth.user.id, name: auth.user.name || auth.user.email },
      parsed.data.contentText,
      parsed.data.contentJson,
      parsed.data.authorNotes
    );

    return NextResponse.json({ success: true, submission: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to resubmit manuscript' },
      { status: 500 }
    );
  }
}

