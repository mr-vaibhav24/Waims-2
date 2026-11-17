import { NextRequest, NextResponse } from 'next/server';
import { defaultBlankBookStore } from '@waims/db';
import { ChapterPlacementRequestSchema } from '@waims/types';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validated = ChapterPlacementRequestSchema.safeParse(body);
  if (!validated.success) {
    return NextResponse.json(
      { error: 'Invalid placement request', details: validated.error.flatten() },
      { status: 400 }
    );
  }

  const eligibility = defaultBlankBookStore.checkEligibility(id, validated.data);
  return NextResponse.json({ success: true, eligibility });
}

