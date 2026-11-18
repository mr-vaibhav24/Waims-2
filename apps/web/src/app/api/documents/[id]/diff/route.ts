import { NextRequest, NextResponse } from 'next/server';
import { defaultDocumentHistoryStore } from '@waims/db';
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
    const { searchParams } = new URL(req.url);
    const fromSnapshotId = searchParams.get('from');
    const toSnapshotId = searchParams.get('to');

    if (!fromSnapshotId || !toSnapshotId) {
      return NextResponse.json(
        { success: false, error: 'Missing required query parameters: "from" and "to" snapshot IDs' },
        { status: 400 }
      );
    }

    const diff = defaultDocumentHistoryStore.compareSnapshots(id, fromSnapshotId, toSnapshotId);

    return NextResponse.json({ success: true, diff });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to compare snapshots' },
      { status: 500 }
    );
  }
}
