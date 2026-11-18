import { NextRequest, NextResponse } from 'next/server';
import {
  RagQuerySchema,
  checkRateLimit,
} from '@waims/types';
import {
  defaultAuthEngine,
  RagHybridRetriever,
  RagIndexStore,
} from '@waims/db';
import { workerFetch } from '@/lib/api-auth';

// Process-scoped RAG index store (starts empty until real opted-in publications are indexed)
const g_rag = globalThis as unknown as { __waimsRagStore?: RagIndexStore };
const globalStore = (g_rag.__waimsRagStore ??= new RagIndexStore());
const fallbackRetriever = new RagHybridRetriever(globalStore);

export async function POST(request: NextRequest) {
  try {
    // 1. Rate limiting by IP: 60 requests per minute
    const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Rate limit exceeded. Please wait before executing more queries.',
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.resetInSeconds || 60),
          },
        }
      );
    }

    // 2. Parse request body
    const body = await request.json().catch(() => ({}));
    const parseResult = RagQuerySchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid search parameters',
          details: parseResult.error.format(),
        },
        { status: 400 }
      );
    }

    const queryParams = parseResult.data;

    // 3. Resolve user session to determine member access level strictly server-side (OWASP A01)
    const token = request.cookies.get('waims_session')?.value;
    const session = token ? defaultAuthEngine.validateSession(token) : null;
    const isMember = Boolean(
      session?.user &&
      (session.user.role === 'admin' ||
       session.user.role === 'super_admin' ||
       session.user.role === 'author' ||
       session.user.role === 'institution_admin' ||
       session.user.role === 'institution_member')
    );

    // 4. Try Python worker endpoint first if reachable, otherwise execute via @waims/db retriever
    try {
      const workerRes = await workerFetch('/ai/rag/retrieve', {
        ...queryParams,
        is_member: isMember,
        book_ids: queryParams.bookIds,
        author_ids: queryParams.authorIds,
        dense_weight: queryParams.denseWeight,
        sparse_weight: queryParams.sparseWeight,
        rrf_k: queryParams.rrfK,
        min_score: queryParams.minScore,
      }, 4000);

      if (workerRes.ok) {
        const workerData = await workerRes.json();
        return NextResponse.json({
          success: true,
          ...workerData,
          isMember,
        });
      }
    } catch {
      // Fallback to in-process @waims/db retriever
    }

    const result = fallbackRetriever.retrieve({
      ...queryParams,
      isMember,
    });

    return NextResponse.json({
      success: true,
      ...result,
      isMember,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'Internal search error',
      },
      { status: 500 }
    );
  }
}

