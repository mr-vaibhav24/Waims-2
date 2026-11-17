import { NextResponse } from 'next/server';
import { listTemplates, STANDARD_TRIM_SIZES } from '@waims/db';

export async function GET() {
  const templates = listTemplates();
  return NextResponse.json({
    templates,
    trimSizes: STANDARD_TRIM_SIZES,
  });
}
