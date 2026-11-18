import { NextRequest, NextResponse } from 'next/server';
import { defaultDocumentHistoryStore } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; snapshotId: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const { id, snapshotId } = await params;
    const snapshot = defaultDocumentHistoryStore.getSnapshot(snapshotId);

    // QC (A01): owner or staff only; same 404 for "missing" and "not yours" (no existence leak)
    if (!snapshot || snapshot.documentId !== id || !defaultDocumentHistoryStore.canAccess(id, auth.user)) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, snapshot });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve snapshot' },
      { status: 500 }
    );
  }
}
