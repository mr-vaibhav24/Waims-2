import { NextRequest, NextResponse } from 'next/server';
import { AIWritingRequestSchema, checkRateLimit } from '@waims/types';
import { AIWritingAssistant } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

/* QC (Claude): signed-in users only + rate limit, now that a real model answers (cost/abuse). */
export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'ai-writing' });
  if (!rate.allowed) return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } });
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  try {
    const body = await request.json();
    const parsed = AIWritingRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request' },
        { status: 400 }
      );
    }

    const response = await AIWritingAssistant.generateSuggestionsAsync(parsed.data);
    return NextResponse.json({ success: true, data: response });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to generate writing suggestions' },
      { status: 500 }
    );
  }
}
