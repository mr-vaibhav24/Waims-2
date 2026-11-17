import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine } from '@waims/db';

export async function GET(request: NextRequest) {
  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const validated = defaultAuthEngine.validateSession(sessionToken);
  if (!validated) {
    const response = NextResponse.json({ authenticated: false }, { status: 401 });
    response.cookies.delete('waims_session');
    return response;
  }

  const sessions = defaultAuthEngine.listSessions(validated.user.id);

  return NextResponse.json({
    authenticated: true,
    user: validated.user,
    sessionsCount: sessions.length
  });
}

export async function DELETE(request: NextRequest) {
  const sessionToken = request.cookies.get('waims_session')?.value;
  if (sessionToken) {
    defaultAuthEngine.revokeSession(sessionToken);
  }

  const response = NextResponse.json({
    success: true,
    message: 'Signed out successfully'
  });
  response.cookies.delete('waims_session');
  return response;
}
