import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine } from '@waims/db';

/** Sign out from a plain form button (POST only, so a link on another site cannot log you out). */
export function POST(request: NextRequest) {
  const token = request.cookies.get('waims_session')?.value;
  if (token) defaultAuthEngine.revokeSession(token);
  // Use browser-relative Location header to avoid internal 0.0.0.0 container redirect
  const res = new NextResponse(null, {
    status: 303,
    headers: { Location: '/login' },
  });
  res.cookies.delete('waims_session');
  return res;
}

export function GET(request: NextRequest) {
  return POST(request);
}
