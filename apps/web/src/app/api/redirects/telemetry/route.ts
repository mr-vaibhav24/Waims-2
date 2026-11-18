import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
} from '@waims/types';
import {
  RedirectTelemetryLogger,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';
import { z } from 'zod';

const g_redir = globalThis as unknown as { __waimsRedirectTelemetry?: RedirectTelemetryLogger };
const globalLogger = (g_redir.__waimsRedirectTelemetry ??= new RedirectTelemetryLogger());

const LogMissSchema = z.object({
  path: z.string().min(1),
  referrer: z.string().optional().nullable(),
  userAgent: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000 });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  try {
    const rawBody = await request.json();
    const parsed = LogMissSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const { path, referrer, userAgent } = parsed.data;

    // Worker proxy attempt
    try {
      const workerRes = await workerFetch('/ai/redirects/log-miss', {
        path,
        referrer,
        user_agent: userAgent,
      }, 3000);
      if (workerRes.ok) {
        const data = await workerRes.json();
        return NextResponse.json(data);
      }
    } catch {
      // Local fallback
    }

    const entry = globalLogger.logMiss(path, referrer, userAgent);
    return NextResponse.json(entry);
  } catch {
    return NextResponse.json({ error: 'Unable to log redirect telemetry' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  // Worker proxy attempt
  try {
    const workerRes = await workerFetch('/ai/redirects/misses', {}, 3000);
    if (workerRes.ok) {
      const data = await workerRes.json();
      return NextResponse.json(data);
    }
  } catch {
    // Local fallback
  }

  const misses = globalLogger.getMisses();
  return NextResponse.json({ misses });
}

