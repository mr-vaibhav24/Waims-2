import { NextRequest, NextResponse } from 'next/server';
import {
  DoiBookMetadataSchema,
  checkRateLimit,
} from '@waims/types';
import {
  validateGoogleScholarCompliance,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'doi-validate' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds) } }
    );
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const rawBody = await request.json();
    const parsed = DoiBookMetadataSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid book metadata format for Google Scholar validation', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const book = parsed.data;

    // Attempt worker validation first
    try {
      const workerRes = await workerFetch('/ai/doi/validate-scholar', book, 5000);
      if (workerRes.ok) {
        const report = await workerRes.json();
        return NextResponse.json(report);
      }
    } catch {
      // Fallback to local DB package validator
    }

    const report = validateGoogleScholarCompliance(book);
    return NextResponse.json(report);
  } catch {
    return NextResponse.json({ error: 'Google Scholar compliance validation failed' }, { status: 500 });
  }
}
