import { NextRequest, NextResponse } from 'next/server';
import { GrammarService } from '@waims/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, word } = body;
    if (!word) {
      return NextResponse.json(
        { success: false, error: 'word is required' },
        { status: 400 }
      );
    }

    GrammarService.ignoreWord(userId || 'current-user', word);
    return NextResponse.json({ success: true, message: `Word '${word}' added to ignore dictionary.` });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update ignore list' },
      { status: 500 }
    );
  }
}
