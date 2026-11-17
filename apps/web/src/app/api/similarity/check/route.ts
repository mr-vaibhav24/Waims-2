import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const SimilarityCheckRequestSchema = z.object({
  documentId: z.string().min(1),
  title: z.string().min(1),
  text: z.string().min(10),
  authorId: z.string().optional(),
  minSpanChars: z.number().int().positive().optional().default(30),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SimilarityCheckRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid similarity check request', details: parsed.error.issues }, { status: 400 });
    }

    const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';
    const workerRes = await fetch(`${workerUrl}/similarity/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data),
    });

    if (!workerRes.ok) {
      const err = await workerRes.text();
      return NextResponse.json({ error: `Worker error: ${err}` }, { status: workerRes.status });
    }

    const report = await workerRes.json();
    return NextResponse.json({ report });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
