import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { z } from 'zod';
import { UpdateCopyrightTrackingInputSchema } from '@waims/types';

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

export async function PATCH(request: Request, context: { params: Promise<{ bookId: string }> }) {
  try {
    const { bookId } = await context.params;
    const body = await request.json();
    const parsed = UpdateCopyrightTrackingInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid copyright tracking update payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const updated = defaultScreenApisStore.updateCopyrightTracking(bookId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: 'Copyright registration not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, registration: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update copyright tracking' }, { status: 500 });
  }
}
