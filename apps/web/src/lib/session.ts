import { cookies } from 'next/headers';
import { defaultAuthEngine } from '@waims/db';

/** Signed-in user for server components and actions (null when signed out). */
export async function getSessionUser() {
  const token = (await cookies()).get('waims_session')?.value;
  const s = token ? defaultAuthEngine.validateSession(token) : null;
  return s ? s.user : null;
}
