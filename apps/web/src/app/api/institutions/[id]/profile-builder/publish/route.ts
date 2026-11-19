import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { ProfileBuilderPublishInputSchema } from '@waims/types';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    let body = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }
    const parsed = ProfileBuilderPublishInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid publish payload', details: parsed.error.issues }, { status: 400 });
    }

    const published = defaultScreenApisStore.publishProfileBuilder(id, parsed.data);
    return NextResponse.json({ ok: true, data: published });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to publish profile builder';
    if (msg.startsWith('GUARDRAIL_VIOLATION')) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    if (msg === 'PROFILE_BUILDER_NOT_FOUND') {
      return NextResponse.json({ error: 'Profile builder data not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to publish profile builder' }, { status: 500 });
  }
}
