import { NextRequest, NextResponse } from 'next/server';
import { defaultCoverStudioStore } from '@waims/db';
import { requireUser } from '../../../../../../../../lib/api-auth';

function readErrorMeta(err: unknown): { code: string; status: number } | null {
  if (typeof err === 'object' && err !== null && 'code' in err && 'status' in err) {
    const rec = err as { code: unknown; status: unknown };
    if (typeof rec.code === 'string' && typeof rec.status === 'number') {
      return { code: rec.code, status: rec.status };
    }
  }
  return null;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; designId: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let name: string | undefined;
  try {
    const body = (await req.json()) as { name?: unknown };
    if (typeof body?.name === 'string') name = body.name;
  } catch {
    // Optional body
  }

  const { id: bookId, designId } = await context.params;
  try {
    const design = defaultCoverStudioStore.duplicateDesign(
      bookId,
      designId,
      { id: auth.user.id, role: auth.user.role },
      name
    );
    return NextResponse.json({ design }, { status: 201 });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Duplicate failed', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to duplicate cover design' }, { status: 500 });
  }
}
