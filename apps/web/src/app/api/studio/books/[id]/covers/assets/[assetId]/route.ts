import { NextRequest, NextResponse } from 'next/server';
import { defaultCoverStudioStore } from '@waims/db';
import { requireUser } from '../../../../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const { id: bookId, assetId } = await context.params;
  const url = new URL(req.url);
  const expiresParam = url.searchParams.get('expires');
  const sigParam = url.searchParams.get('sig');

  let actor: { id: string; role: string } | null = null;
  let sig: { expires: number; signature: string } | null = null;

  if (expiresParam && sigParam) {
    const expiresNum = parseInt(expiresParam, 10);
    if (!Number.isNaN(expiresNum)) {
      sig = { expires: expiresNum, signature: sigParam };
    }
  }

  // If no valid signature parameters, fall back to session user authentication
  if (!sig) {
    const auth = requireUser(req);
    if ('user' in auth) {
      actor = { id: auth.user.id, role: auth.user.role };
    }
  }

  try {
    const asset = defaultCoverStudioStore.getAssetBytes(bookId, assetId, { actor, sig });
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        'Content-Type': asset.mimeType,
        'Content-Length': String(asset.buffer.length),
        'Cache-Control': 'private, max-age=3600',
        'Content-Disposition': 'inline',
      },
    });
  } catch {
    // Deny by default: private resources return 404 to avoid leaking existence (Rule 2)
    return NextResponse.json({ error: 'Cover asset not found' }, { status: 404 });
  }
}
