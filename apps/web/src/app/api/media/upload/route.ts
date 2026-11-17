import { NextRequest, NextResponse } from 'next/server';
import { PresignedUploadRequestSchema, checkRateLimit } from '@waims/types';
import { defaultAuthEngine, generateSignedUploadUrl } from '@waims/db';

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60000 });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Media upload rate limit exceeded' }, { status: 429 });
  }

  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized: Sign in required to upload files' }, { status: 401 });
  }

  const validated = defaultAuthEngine.validateSession(sessionToken);
  if (!validated) {
    return NextResponse.json({ error: 'Unauthorized: Invalid session' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = PresignedUploadRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid upload request', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const uploadInfo = generateSignedUploadUrl(parsed.data, validated.user.id);
    return NextResponse.json(uploadInfo, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Media upload initiation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
