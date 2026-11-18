import { NextRequest, NextResponse } from 'next/server';
import {
  AskThisBookRequestSchema,
  checkRateLimit,
} from '@waims/types';
import {
  defaultAuthEngine,
  AskThisBookEngine,
  RagHybridRetriever,
  RagIndexStore,
} from '@waims/db';
import { workerFetch } from '@/lib/api-auth';

// Process-scoped RAG index store (starts empty until real opted-in books are indexed)
const g_rag = globalThis as unknown as { __waimsRagStore?: RagIndexStore };
const globalStore = (g_rag.__waimsRagStore ??= new RagIndexStore());
const fallbackRetriever = new RagHybridRetriever(globalStore);
const fallbackEngine = new AskThisBookEngine(fallbackRetriever);

export async function POST(request: NextRequest) {
  try {
    // 1. Rate limiting by IP: 60 requests per minute
    const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Rate limit exceeded. Please wait before asking more questions.',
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
    const parseResult = AskThisBookRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid assistant request parameters',
          details: parseResult.error.format(),
        },
        { status: 400 }
      );
    }

    const reqData = parseResult.data;
    if (!reqData.query && !reqData.audioInputBase64) {
      return NextResponse.json(
        {
          success: false,
          error: 'Either query text or audio input must be provided',
        },
        { status: 400 }
      );
    }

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

    // 4. Try Python worker endpoint first if reachable
    try {
      const workerRes = await workerFetch('/ai/assistant/ask', {
        query: reqData.query,
        book_id: reqData.bookId,
        audio_base64: reqData.audioInputBase64,
        audio_format: reqData.audioFormat || 'wav',
        language: reqData.language || 'auto',
        is_member: isMember,
        include_voice_output: reqData.includeVoiceOutput || false,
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
      // Fallback to in-process @waims/db assistant engine
    }

    // 5. In-process fallback execution
    const result = await fallbackEngine.ask({
      ...reqData,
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
        error: 'Internal assistant error',
      },
      { status: 500 }
    );
  }
}
