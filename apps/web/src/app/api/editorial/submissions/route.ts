import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialStore } from '@waims/db';
import { CreateSubmissionRequestSchema, type SubmissionStatus } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(req: NextRequest) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') as SubmissionStatus | null;
    const publicationType = searchParams.get('publicationType') || undefined;
    const reviewerId = searchParams.get('reviewerId') || undefined;

    const submissions = defaultEditorialStore.listSubmissions(auth.user, {
      status: status || undefined,
      publicationType,
      reviewerId,
    });

    return NextResponse.json({ success: true, submissions });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to list submissions' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const body = await req.json();
    const parsed = CreateSubmissionRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid submission payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const submission = await defaultEditorialStore.createSubmission(parsed.data, {
      id: auth.user.id,
      name: auth.user.name || auth.user.email,
      role: auth.user.role,
    });

    return NextResponse.json({ success: true, submission }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create submission' },
      { status: 500 }
    );
  }
}

