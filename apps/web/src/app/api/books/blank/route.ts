import { NextRequest, NextResponse } from 'next/server';
import { defaultBlankBookStore } from '@waims/db';
import { CreateBlankBookRequestSchema, checkRateLimit, type UserContext, type AcademicStream, type BlankBookStatus } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const stream = (searchParams.get('stream') as AcademicStream) || undefined;
  const status = (searchParams.get('status') as BlankBookStatus) || undefined;
  const language = searchParams.get('language') || undefined;
  const targetGeography = searchParams.get('geography') || undefined;
  const maxPriceInr = searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!, 10) : undefined;
  const qrateScore = searchParams.get('qrate') ? parseInt(searchParams.get('qrate')!, 10) : undefined;

  const books = defaultBlankBookStore.listBooks({
    stream,
    status,
    language,
    targetGeography,
    maxPriceInr,
    qrateScore,
  });

  return NextResponse.json({ success: true, books });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'blank-books-create' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  if (sessionUser.role !== 'admin' && sessionUser.role !== 'super_admin') {
    return NextResponse.json(
      { error: 'Forbidden: Only administrators may create blank books' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validated = CreateBlankBookRequestSchema.safeParse(body);
  if (!validated.success) {
    return NextResponse.json(
      { error: 'Invalid book creation request', details: validated.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const book = await defaultBlankBookStore.createBook(validated.data, userContext);
    return NextResponse.json({ success: true, book }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Creation failed';
    const status = message.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "Forbidden" : "Request failed" }, { status });
  }
}
