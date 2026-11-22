import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { ChapterReviewActionSchema } from '@waims/types';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const queue = defaultScreenApisStore.getInstitutionChapters(id);
    const history = defaultScreenApisStore.getChapterReviewHistory(id);

    return NextResponse.json({
      ok: true,
      institutionId: id,
      queue,
      history,
      stats: {
        total: queue.length,
        approved: queue.filter((c) => c.status === 'approved').length,
        pending: queue.filter((c) => c.status === 'pending').length,
        revisions: queue.filter((c) => c.status === 'revision_requested').length,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch institution reviews' }, { status: 500 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const parsed = ChapterReviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid chapter action payload', details: parsed.error.issues }, { status: 400 });
    }

    const result = defaultScreenApisStore.reviewChapterAction(id, parsed.data);
    const history = defaultScreenApisStore.getChapterReviewHistory(id);
    const queue = defaultScreenApisStore.getInstitutionChapters(id);

    return NextResponse.json({
      ok: true,
      result,
      history,
      queue,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to record chapter review action' }, { status: 500 });
  }
}
