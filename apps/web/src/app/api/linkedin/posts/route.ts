import { NextRequest, NextResponse } from 'next/server';
import {
  GenerateLinkedInPostInputSchema,
  SlidingWindowRateLimiter,
  toSafeErrorResponse
} from '@waims/types';
import { defaultLinkedInPostEngine } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

const limiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 20 });

export async function GET(request: NextRequest) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const posts = defaultLinkedInPostEngine.listPosts({
      id: auth.user.id,
      role: auth.user.role,
      name: auth.user.name
    });

    return NextResponse.json(
      { success: true, posts },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const rate = limiter.check(`linkedin-generate:${auth.user.id}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many generation requests. Please try again shortly.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = GenerateLinkedInPostInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid LinkedIn post generation payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const draft = await defaultLinkedInPostEngine.generatePosts(
      { id: auth.user.id, role: auth.user.role, name: auth.user.name },
      parsed.data
    );

    return NextResponse.json(
      { success: true, post: draft },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
