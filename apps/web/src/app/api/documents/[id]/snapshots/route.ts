import { NextRequest, NextResponse } from 'next/server';
import { defaultDocumentHistoryStore } from '@waims/db';
import { CreateSnapshotRequestSchema } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const { id } = await params;
    // QC (A01): only the owner or staff who may edit any book; others get 404 (no existence leak)
    if (defaultDocumentHistoryStore.hasDocument(id) && !defaultDocumentHistoryStore.canAccess(id, auth.user)) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }
    const snapshots = defaultDocumentHistoryStore.listSnapshots(id);

    return NextResponse.json({ success: true, snapshots });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to list snapshots' },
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

    const parsed = CreateSnapshotRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid snapshot payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    // Role check: readers cannot create snapshots
    if (auth.user.role === 'reader') {
      return NextResponse.json(
        { success: false, error: 'Forbidden: readers cannot create document snapshots' },
        { status: 403 }
      );
    }

    const snapshot = await defaultDocumentHistoryStore.createSnapshot({
      documentId: id,
      trigger: parsed.data.trigger,
      title: parsed.data.title,
      contentJson: parsed.data.contentJson,
      contentText: parsed.data.contentText,
      user: {
        id: auth.user.id,
        name: auth.user.name || auth.user.email,
        role: auth.user.role,
      },
      metadata: parsed.data.metadata,
    });

    return NextResponse.json({ success: true, snapshot }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to create snapshot' },
      { status: 500 }
    );
  }
}
