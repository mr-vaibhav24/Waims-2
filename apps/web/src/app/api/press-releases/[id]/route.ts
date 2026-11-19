import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const item = defaultScreenApisStore.getPressReleaseById(id);
    if (!item) {
      return NextResponse.json({ error: 'Press release not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, pressRelease: item, newsArticleJsonLd: item.newsArticleJsonLd });
  } catch {
    return NextResponse.json({ error: 'Failed to retrieve press release' }, { status: 500 });
  }
}
