import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine, generateSignedDownloadUrl } from '@waims/db';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const fileKey = searchParams.get('key');
  const authorId = searchParams.get('authorId') || undefined;

  if (!fileKey) {
    return NextResponse.json({ error: 'Query parameter key is required' }, { status: 400 });
  }

  const sessionToken = request.cookies.get('waims_session')?.value;
  const validated = sessionToken ? defaultAuthEngine.validateSession(sessionToken) : null;

  try {
    const downloadInfo = generateSignedDownloadUrl(
      fileKey,
      validated?.user,
      { authorId, status: 'draft' }
    );
    return NextResponse.json(downloadInfo, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Forbidden';
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
