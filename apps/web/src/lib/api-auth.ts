import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine } from '@waims/db';

type SessionUser = NonNullable<ReturnType<typeof defaultAuthEngine.validateSession>>['user'];

/**
 * Resolve the signed-in user from the session cookie (QC helper, P2-T09).
 * Returns the user, or a 401 response to send back as-is.
 */
export function requireUser(request: NextRequest): { user: SessionUser } | { response: NextResponse } {
  const token = request.cookies.get('waims_session')?.value;
  const validated = token ? defaultAuthEngine.validateSession(token) : null;
  if (!validated) {
    return { response: NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 }) };
  }
  return { user: validated.user };
}

/** Call the internal worker with the shared token and a timeout. */
export async function workerFetch(path: string, body: unknown, timeoutMs = 10_000): Promise<Response> {
  const base = process.env.WORKER_URL || 'http://localhost:8000';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.WORKER_INTERNAL_TOKEN) headers['X-Internal-Token'] = process.env.WORKER_INTERNAL_TOKEN;
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
}
