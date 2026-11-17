import { NextResponse } from 'next/server';
import { listTemplates, STANDARD_TRIM_SIZES } from '@waims/db';

export async function GET() {
  // Public catalogue of layout templates (no user data). Liquid/CSS sources are not exposed.
  const templates = listTemplates().map(({ liquidSource: _l, cssSource: _c, ...meta }) => meta);
  return NextResponse.json({ templates, trimSizes: STANDARD_TRIM_SIZES });
}
