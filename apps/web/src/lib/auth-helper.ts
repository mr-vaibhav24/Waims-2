import { NextRequest } from 'next/server';
import { defaultAuthEngine } from '@waims/db';
import type { SessionUser } from '@waims/types';

export function getSessionUser(req: NextRequest): SessionUser | null {
  const token =
    req.cookies.get('waims_session')?.value ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (!token) return null;
  const validated = defaultAuthEngine.validateSession(token);
  return validated ? validated.user : null;
}
