import { NextRequest, NextResponse } from 'next/server';
import { defaultBlankBookStore } from '@waims/db';
import { UpdateBlankBookRequestSchema, type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = defaultBlankBookStore.getBook(id);
  if (!book) {
    return NextResponse.json({ error: 'Blank book not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, book });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  if (sessionUser.role !== 'admin' && sessionUser.role !== 'super_admin') {
    return NextResponse.json(
      { error: 'Forbidden: Only administrators may update blank books' },
      { status: 403 }
    );
  }

  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validated = UpdateBlankBookRequestSchema.safeParse(body);
  if (!validated.success) {
    return NextResponse.json(
      { error: 'Invalid update request', details: validated.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const book = await defaultBlankBookStore.updateBook(id, validated.data, userContext);
    return NextResponse.json({ success: true, book });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Update failed';
    const status = message.includes('not found') ? 404 : message.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: status === 404 ? 'Blank book not found' : 'Update failed' }, { status });
  }
}
