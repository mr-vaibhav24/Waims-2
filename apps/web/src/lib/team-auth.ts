import { NextRequest } from 'next/server';
import { clientIp, type UserContext } from '@waims/types';
import { defaultAuthEngine, defaultInstitutionEngine, defaultTeamInviteEngine } from '@waims/db';

export interface AuthenticatedSession {
  user: UserContext & { email: string; name: string };
  ipAddress: string;
}

/**
 * Resolves the signed-in session user and binds their institutionId for institution_admin tenancy checks.
 * Prevents an institution_admin of Institution A from managing Institution B (OWASP A01 IDOR defense).
 */
export function resolveTeamSession(
  request: NextRequest,
  targetInstitutionId?: string
): AuthenticatedSession | null {
  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) return null;

  const validated = defaultAuthEngine.validateSession(sessionToken);
  if (!validated?.user) return null;

  const baseUser = validated.user;
  let boundInstitutionId: string | null | undefined = undefined;

  if (baseUser.role === 'institution_admin') {
    // Check if the user is billing owner or active institution_admin of targetInstitutionId
    if (targetInstitutionId) {
      const inst = defaultInstitutionEngine.getInstitution(targetInstitutionId);
      if (inst && inst.billingOwnerId === baseUser.id) {
        boundInstitutionId = inst.id;
      } else {
        // Check if registered as an active institution_admin member in TeamInviteEngine
        const adminCheck = defaultTeamInviteEngine.listMembers(
          { id: 'system-resolver', role: 'super_admin' },
          { institutionId: targetInstitutionId, role: 'institution_admin', status: 'active', limit: 100 }
        );
        const match = adminCheck.data.find(
          (m) => m.userId === baseUser.id || m.email.toLowerCase() === baseUser.email.toLowerCase()
        );
        boundInstitutionId = match ? targetInstitutionId : '__unmatched_institution__';
      }
    } else {
      boundInstitutionId = '__unmatched_institution__';
    }
  }

  return {
    user: {
      id: baseUser.id,
      email: baseUser.email,
      name: baseUser.name,
      role: baseUser.role,
      institutionId: boundInstitutionId
    },
    ipAddress: clientIp(request)
  };
}
