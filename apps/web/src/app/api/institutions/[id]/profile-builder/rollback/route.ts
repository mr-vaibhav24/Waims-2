import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { ProfileBuilderRollbackInputSchema } from '@waims/types';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ProfileBuilderRollbackInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid rollback payload', details: parsed.error.issues }, { status: 400 });
    }

    const restored = defaultScreenApisStore.rollbackProfileBuilder(id, parsed.data.version);
    return NextResponse.json({ ok: true, data: restored });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to rollback';
    if (msg === 'VERSION_NOT_FOUND') {
      return NextResponse.json({ error: 'Target version not found in history' }, { status: 404 });
    }
    if (msg === 'PROFILE_BUILDER_NOT_FOUND') {
      return NextResponse.json({ error: 'Profile builder data not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to rollback profile builder' }, { status: 500 });
  }
}
