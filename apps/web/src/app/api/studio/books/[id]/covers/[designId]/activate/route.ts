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

  const { id: bookId, designId } = await context.params;
  try {
    const design = defaultCoverStudioStore.activateDesign(bookId, designId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ design });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Activation failed', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to activate cover design' }, { status: 500 });
  }
}
