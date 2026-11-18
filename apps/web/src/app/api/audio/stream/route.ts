import { NextRequest, NextResponse } from 'next/server';
import { defaultAudioStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'audio-stream' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const bookId = searchParams.get('bookId');
  const chapterId = searchParams.get('chapterId');
  const expiresStr = searchParams.get('expires');
  const sig = searchParams.get('sig');

  if (!bookId || !chapterId || !expiresStr || !sig) {
    return NextResponse.json({ error: 'Missing required audio stream parameters' }, { status: 400 });
  }

  const expires = parseInt(expiresStr, 10);
  if (isNaN(expires)) {
    return NextResponse.json({ error: 'Invalid expiration timestamp' }, { status: 400 });
  }

  // Security check: verify tamper-proof HMAC-SHA256 signature (OWASP A01 + A04)
  const isValid = defaultAudioStore.verifySignedAudioUrl(bookId, chapterId, expires, sig);
  if (!isValid) {
    return NextResponse.json(
      { error: 'Forbidden: Invalid or expired signed audio URL' },
      { status: 403 }
    );
  }

  const fileKey = `audiobooks/${bookId}/${chapterId}.wav`;
  const audioBuffer = defaultAudioStore.getAudioFile(fileKey);

  if (!audioBuffer) {
    return NextResponse.json({ error: 'Audio file not found' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(audioBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'audio/wav',
      'Content-Length': String(audioBuffer.length),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=900',
    },
  });
}
