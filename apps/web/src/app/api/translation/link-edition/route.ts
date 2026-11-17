import { NextRequest, NextResponse } from 'next/server';
import { LinkEditionRequestSchema } from '@waims/types';
import { TranslationService } from '@waims/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');
    if (!bookId) {
      return NextResponse.json(
        { success: false, error: 'bookId is required' },
        { status: 400 }
      );
    }
    const editions = TranslationService.getLinkedEditions(bookId);
    return NextResponse.json({ success: true, count: editions.length, data: editions });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch linked editions' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = LinkEditionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
        { status: 400 }
      );
    }

    const linked = TranslationService.linkEdition(parsed.data);
    return NextResponse.json({ success: true, data: linked }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to link edition' },
      { status: 500 }
    );
  }
}
