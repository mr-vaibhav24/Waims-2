import { NextRequest, NextResponse } from 'next/server';
import {
  PodTrimSizeSchema,
  PodPaperTypeSchema,
  checkRateLimit,
} from '@waims/types';
import {
  validatePodSpecifications,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';
import { z } from 'zod';

const RequestSchema = z.object({
  pageCount: z.number().int().min(24),
  trimSize: PodTrimSizeSchema.default('royal_octavo'),
  paperType: PodPaperTypeSchema.default('cream_70gsm'),
  interiorDpi: z.number().optional().default(300),
  coverDpi: z.number().optional().default(300),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'dist-pod-calc' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const rawBody = await request.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid POD parameters', details: parsed.error.format() }, { status: 400 });
    }

    const { pageCount, trimSize, paperType, interiorDpi, coverDpi } = parsed.data;

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/distribution/pod/validate', {
        page_count: pageCount,
        trim_size: trimSize,
        paper_type: paperType,
        interior_dpi: interiorDpi,
        cover_dpi: coverDpi,
      }, 3000);
      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json(data);
      }
    } catch {
      // Local fallback
    }

    const report = validatePodSpecifications({
      pageCount,
      trimSize,
      paperType,
      interiorDpi,
      coverDpi,
    });

    return NextResponse.json(report);
  } catch {
    return NextResponse.json({ error: 'Unable to calculate POD specifications' }, { status: 500 });
  }
}
