import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialStore } from '@waims/db';
import { AddReviewCommentRequestSchema } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const { id } = await params;
    const comments = defaultEditorialStore.listComments(id, auth.user);

    return NextResponse.json({ success: true, comments });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to list comments' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const { id } = await params;
    const body = await req.json();

    const parsed = AddReviewCommentRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid comment payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const comment = await defaultEditorialStore.addComment(
      id,
      parsed.data,
      {
        id: auth.user.id,
        name: auth.user.name || auth.user.email,
        role: auth.user.role,
      }
    );

    return NextResponse.json({ success: true, comment }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to add comment' },
      { status: 500 }
    );
  }
}

