import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { CreatePeriodicalIssueInputSchema } from '@waims/types';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const issues = defaultScreenApisStore.getPeriodicalIssues(id);
  return NextResponse.json({ issues });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = CreatePeriodicalIssueInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid periodical issue payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const created = defaultScreenApisStore.createPeriodicalIssue(id, parsed.data);
    return NextResponse.json({ ok: true, issue: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create periodical issue' }, { status: 500 });
  }
}
