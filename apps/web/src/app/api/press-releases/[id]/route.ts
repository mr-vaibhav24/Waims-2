import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { z } from 'zod';

const UpdatePressReleaseSchema = z.object({
  status: z.enum(['draft', 'ordered', 'distributed']),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const release = defaultScreenApisStore.getPressReleaseById(id);
  if (!release) {
    return NextResponse.json({ error: 'Press release not found' }, { status: 404 });
  }
  return NextResponse.json({ pressRelease: release });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdatePressReleaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid update payload', details: parsed.error.issues },
        { status: 400 }
      );
    }
    const updated = defaultScreenApisStore.updatePressReleaseStatus(id, parsed.data.status);
    if (!updated) {
      return NextResponse.json({ error: 'Press release not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, pressRelease: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update press release' }, { status: 500 });
  }
}
