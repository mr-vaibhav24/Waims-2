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

    const response = AIWritingAssistant.generateSuggestions(parsed.data);
    return NextResponse.json({ success: true, data: response });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to generate writing suggestions' },
      { status: 500 }
    );
  }
}
