import { NextRequest, NextResponse } from 'next/server';
import { defaultPublishingAgreementStore } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

function readErrorMeta(err: unknown): { code: string; status: number } | null {
  if (typeof err === 'object' && err !== null && 'code' in err && 'status' in err) {
    const rec = err as { code: unknown; status: unknown };
    if (typeof rec.code === 'string' && typeof rec.status === 'number') {
      return { code: rec.code, status: rec.status };
    }
  }
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { submissionId } = await context.params;
  try {
    const status = defaultPublishingAgreementStore.getPublishStatus(submissionId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json(status);
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Submission not found', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to load publish status' }, { status: 500 });
  }
}
