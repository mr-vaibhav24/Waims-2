import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { CreateCallForPapersInputSchema } from '@waims/types';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const calls = defaultScreenApisStore.getCallForPapers(id);
  return NextResponse.json({ callsForPapers: calls });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = CreateCallForPapersInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid call for papers payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const created = defaultScreenApisStore.createCallForPapers(id, parsed.data);
    return NextResponse.json({ ok: true, callForPapers: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create call for papers' }, { status: 500 });
  }
}
