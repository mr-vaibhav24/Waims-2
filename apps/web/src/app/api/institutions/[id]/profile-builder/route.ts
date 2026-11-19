import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { ProfileBuilderDataSchema, validateProfileBuilderGuardrails } from '@waims/types';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const data = defaultScreenApisStore.getProfileBuilderData(id);
  if (!data) {
    return NextResponse.json({ error: 'Profile builder data not found' }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ProfileBuilderDataSchema.safeParse({ ...body, institutionId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid profile builder data', details: parsed.error.issues }, { status: 400 });
    }

    const guardrail = validateProfileBuilderGuardrails(parsed.data.puckBlocks);
    if (!guardrail.valid) {
      return NextResponse.json({ error: 'Guardrail violation', details: guardrail.errors }, { status: 400 });
    }

    const saved = defaultScreenApisStore.saveProfileBuilderData(parsed.data);
    return NextResponse.json({ ok: true, data: saved });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save profile builder data';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
