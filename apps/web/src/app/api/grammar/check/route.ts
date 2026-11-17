import { NextRequest, NextResponse } from 'next/server';
import { CheckTextRequestSchema } from '@waims/types';
import { GrammarService } from '@waims/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CheckTextRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
        { status: 400 }
      );
    }

    const { text, language, ignoredWords } = parsed.data;

    // Check through worker if available or use local service
    try {
      const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';
      const workerRes = await fetch(`${workerUrl}/grammar/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          language,
          ignoredWords,
        }),
      });

      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json({ success: true, data });
      }
    } catch {
      // Local fallback
    }

    const result = GrammarService.checkText(parsed.data);
    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to check grammar' },
      { status: 500 }
    );
  }
}
