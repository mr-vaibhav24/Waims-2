import { NextRequest, NextResponse } from 'next/server';
import { AIWritingRequestSchema } from '@waims/types';
import { AIWritingAssistant } from '@waims/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = AIWritingRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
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
