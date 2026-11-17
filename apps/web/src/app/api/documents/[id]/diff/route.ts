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
      { success: false, error: error.message || 'Failed to compare snapshots' },
      { status: 500 }
    );
  }
}
