import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  can,
  AssignIdentifiersInputSchema,
} from '@waims/types';
import {
  assignBookIdentifiers,
  AssignIdentifiersError,
  defaultPublicCatalogRepository,
} from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, {
    limit: 60,
    windowMs: 60_000,
    bucket: 'admin-book-identifiers-get',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'publication.publish') && !['admin', 'super_admin'].includes(auth.user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Admin access required to view publication identifiers' },
      { status: 403 }
    );
  }

  const { id } = await params;
  const item = defaultPublicCatalogRepository.getCatalogItem(id);
  if (!item) {
    return NextResponse.json({ error: 'Publication not found' }, { status: 404 });
  }

  return NextResponse.json({
    bookId: item.id,
    title: item.title,
    isbn: item.isbn,
    doi: item.doi,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, {
    limit: 30,
    windowMs: 60_000,
    bucket: 'admin-book-identifiers-post',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'publication.publish') && !['admin', 'super_admin'].includes(auth.user.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Admin access required to assign publication identifiers' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = AssignIdentifiersInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid identifier assignment payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id } = await params;
  try {
    const result = await assignBookIdentifiers({
      bookId: id,
      submissionId: parsed.data.submissionId,
      isbn: parsed.data.isbn,
      doi: parsed.data.doi,
      actor: auth.user,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof AssignIdentifiersError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to assign book identifiers' }, { status: 500 });
  }
}
