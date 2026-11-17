import { NextRequest, NextResponse } from 'next/server';
import { defaultDealPipelineEngine, renderPrintableQuoteHtml } from '@waims/db';
import {
  CreateDealQuoteRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/deals/[id]/quotes
 * Lists quotes on a deal, or when ?format=html is requested, returns an XSS-safe printable HTML quotation.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'deals-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const deal = defaultDealPipelineEngine.getDeal(auth.user, id);
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format');
    const quoteId = searchParams.get('quoteId') || deal.activeQuoteId;

    if (format === 'html') {
      const quote = deal.quotes.find((q) => q.id === quoteId);
      if (!quote) {
        return NextResponse.json({ success: false, error: 'Quote not found.' }, { status: 404, headers: NO_STORE });
      }
      const html = renderPrintableQuoteHtml(deal, quote);
      return new NextResponse(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox"
        }
      });
    }

    return NextResponse.json(
      { success: true, activeQuoteId: deal.activeQuoteId, quotes: deal.quotes },
      { status: 200, headers: NO_STORE }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * POST /api/deals/[id]/quotes
 * Issues a new itemized GST quote for the deal (admin or assigned consultant only).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'deals-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = CreateDealQuoteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid quote payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await defaultDealPipelineEngine.createQuote(auth.user, id, parsed.data, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, ...result }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
