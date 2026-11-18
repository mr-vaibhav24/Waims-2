import { NextRequest, NextResponse } from 'next/server';
import { defaultEventTicketingEngine, renderWalletTicketHtml } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'tickets-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const ticket = defaultEventTicketingEngine.getTicket(auth.user, id);
    const { searchParams } = new URL(request.url);

    if (searchParams.get('format') === 'html') {
      return new NextResponse(renderWalletTicketHtml(ticket), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'none'; sandbox"
        }
      });
    }

    return NextResponse.json({ success: true, ticket }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
