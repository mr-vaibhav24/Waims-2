import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { z } from 'zod';

const CreatePressReleaseInputSchema = z.object({
  bookId: z.string().min(1),
  headline: z.string().min(5).max(180),
  body: z.string().min(20).max(5000),
  targetOutlets: z.array(z.string()).default([]),
  status: z.enum(['draft', 'ordered', 'distributed']).default('draft'),
});

export async function GET() {
  const releases = defaultScreenApisStore.getPressReleases();
  return NextResponse.json({ releases });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreatePressReleaseInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid press release payload', details: parsed.error.issues }, { status: 400 });
    }
    const created = defaultScreenApisStore.createPressRelease(parsed.data);
    return NextResponse.json({ ok: true, pressRelease: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create press release' }, { status: 500 });
  }
}

