import { NextRequest, NextResponse } from 'next/server';
import { CreateTranslationJobRequestSchema } from '@waims/types';
import { TranslationService } from '@waims/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const parentBookId = searchParams.get('parentBookId') || undefined;
    const jobs = TranslationService.listJobs(parentBookId);
    return NextResponse.json({ success: true, count: jobs.length, data: jobs });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to list translation jobs' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateTranslationJobRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
        { status: 400 }
      );
    }

    const job = TranslationService.createJob(parsed.data);
    return NextResponse.json({ success: true, data: job }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create translation job' },
      { status: 500 }
    );
  }
}
