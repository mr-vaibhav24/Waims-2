import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { ChapterReviewActionSchema } from '@waims/types';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ChapterReviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid chapter action payload' }, { status: 400 });
    }
    const result = defaultScreenApisStore.reviewChapterAction(id, parsed.data);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Could not process chapter review' }, { status: 500 });
  }
}

