import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
} from '@waims/types';
import {
  resolveLegacyRedirect,
} from '@waims/db';
import { workerFetch } from '@/lib/api-auth';
import { z } from 'zod';

const RequestSchema = z.object({
  pathOrUrl: z.string().min(1),
  host: z.string().optional(),
  baseUrl: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 120, windowMs: 60_000 });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  try {
    const rawBody = await request.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const { pathOrUrl, host, baseUrl } = parsed.data;

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/redirects/resolve', {
        path_or_url: pathOrUrl,
        host,
        base_url: baseUrl,
      }, 3000);
      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json(data);
      }
    } catch {
      // Local fallback
    }

    const result = resolveLegacyRedirect(pathOrUrl, { host, baseUrl });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Unable to resolve redirect' }, { status: 500 });
  }
}

