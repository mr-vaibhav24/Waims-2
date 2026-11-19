import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { z } from 'zod';

const SubmitCopyrightSchema = z.object({
  diaryNumber: z.string().optional(),
});

export async function GET(_request: Request, context: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await context.params;
  const registration = defaultScreenApisStore.getCopyright(bookId);
  if (!registration) {
    return NextResponse.json({ error: 'Copyright registration not found' }, { status: 404 });
  }
  return NextResponse.json(registration);
}

export async function POST(request: Request, context: { params: Promise<{ bookId: string }> }) {
  try {
    const { bookId } = await context.params;
    let diaryNumber: string | undefined;
    try {
      const body = await request.json();
      const parsed = SubmitCopyrightSchema.safeParse(body);
      if (parsed.success) {
        diaryNumber = parsed.data.diaryNumber;
      }
    } catch {
      // JSON body optional
    }
    const result = defaultScreenApisStore.submitCopyright(bookId, diaryNumber);
    return NextResponse.json({ ok: true, registration: result }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to submit copyright registration' }, { status: 500 });
  }
}

