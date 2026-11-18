import { NextRequest, NextResponse } from 'next/server';
import { defaultExportEngine } from '@waims/db';
import { CreateExportRequestSchema, checkRateLimit, type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 15, windowMs: 60_000, bucket: 'exports-create' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many export requests' },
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

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validated = CreateExportRequestSchema.safeParse(body);
  if (!validated.success) {
    return NextResponse.json(
      { error: 'Invalid export request', details: validated.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const bookTitle = typeof body.title === 'string' ? body.title : 'WAIMS Publication';
    // QC: never export invented placeholder content; the caller must send the chapters
    if (!Array.isArray(body.chapters) || body.chapters.length === 0 || body.chapters.length > 500) {
      return NextResponse.json({ error: 'chapters (1-500) are required' }, { status: 400 });
    }
    const chapters = body.chapters;

    const job = await defaultExportEngine.createExportJob(
      validated.data,
      userContext,
      {
        title: bookTitle,
        authorId: userContext.id,
        authorName: sessionUser.name,
      }
    );

    // Execute the export pipeline
    const completedJob = await defaultExportEngine.executeExport(job.id, {
      id: validated.data.bookId,
      title: bookTitle,
      authorId: userContext.id,
      authorName: sessionUser.name,
      chapters,
      language: validated.data.options?.language,
      isbn: validated.data.options?.isbn,
      publisher: validated.data.options?.publisher,
    });

    return NextResponse.json({ success: true, job: completedJob }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Export failed';
    const status = message.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? 'Not found' : 'Export request failed' }, { status: status === 403 ? 404 : status });
  }
}

