import { NextRequest, NextResponse } from 'next/server';
import { defaultDocumentHistoryStore } from '@waims/db';
import { RestoreSnapshotRequestSchema } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(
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
    const body = await req.json();

    const parsed = RestoreSnapshotRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid restore payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    if (auth.user.role === 'reader') {
      return NextResponse.json(
        { success: false, error: 'Forbidden: readers cannot restore documents' },
        { status: 403 }
      );
    }

    const result = await defaultDocumentHistoryStore.restoreSnapshot(
      id,
      parsed.data.snapshotId,
      {
        id: auth.user.id,
        name: auth.user.name || auth.user.email,
        role: auth.user.role,
      },
      parsed.data.reason
    );

    return NextResponse.json({
      success: true,
      restoredDocument: result.restoredDocument,
      backupSnapshot: result.backupSnapshot,
      restoredFrom: result.restoredFrom,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to restore snapshot' },
      { status: 500 }
    );
  }
}
