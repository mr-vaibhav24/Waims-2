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

    if (!snapshot || snapshot.documentId !== id) {
      return NextResponse.json(
        { success: false, error: `Snapshot '${snapshotId}' not found for document '${id}'` },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, snapshot });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to retrieve snapshot' },
      { status: 500 }
    );
  }
}
