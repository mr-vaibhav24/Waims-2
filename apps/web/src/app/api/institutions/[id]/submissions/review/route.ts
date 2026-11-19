import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { ChapterReviewActionSchema, toSafeErrorResponse } from '@waims/types';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const history = defaultScreenApisStore.getChapterReviewHistory(id);
  return NextResponse.json({ institutionId: id, history });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ChapterReviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid chapter action payload', details: parsed.error.issues }, { status: 400 });
    }
    const result = defaultScreenApisStore.reviewChapterAction(id, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

