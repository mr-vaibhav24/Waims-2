import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { UpdatePressReleaseStatusInputSchema } from '@waims/types';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdatePressReleaseStatusInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid press release status payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const updated = defaultScreenApisStore.updatePressReleaseStatus(
      id,
      parsed.data.status,
      {
        editorNotes: parsed.data.editorNotes,
        reviewedBy: parsed.data.reviewedBy || 'editor',
      }
    );

    if (!updated) {
      return NextResponse.json({ error: 'Press release not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, pressRelease: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update press release status' }, { status: 500 });
  }
}
