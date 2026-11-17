import { NextRequest, NextResponse } from 'next/server';
import { defaultQrateStore } from '@waims/db';
import { QrateAppealRequestSchema } from '@waims/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = QrateAppealRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid appeal request', details: parsed.error.errors },
        { status: 400 }
      );
    }

    const result = defaultQrateStore.submitAppeal(parsed.data);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Appeal submission failed', details: error.message },
      { status: 400 }
    );
  }
}
