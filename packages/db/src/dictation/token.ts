import { createHmac, timingSafeEqual } from 'node:crypto';

export interface DictationTokenPayload {
  userId: string;
  projectId: string;
  expiresAtMs: number;
}

export interface VerifyDictationTokenResult {
  valid: boolean;
  userId?: string;
  projectId?: string;
  expired?: boolean;
}

function getDictationSigningSecret(): string {
  return (
    process.env.DICTATION_SIGNING_SECRET ||
    process.env.WORKER_INTERNAL_TOKEN ||
    'dev-waims-dictation-secret-salt-32chars-min!'
  );
}

/**
 * Creates a short-lived HMAC-SHA256 signed token for streaming dictation.
 * @param userId Authenticated author ID
 * @param projectId Project/Chapter ID being dictated
 * @param ttlSeconds Token lifetime (default 300s = 5 minutes)
 */
export function createDictationToken(
  userId: string,
  projectId: string,
  ttlSeconds = 300
): string {
  if (!userId || !projectId) {
    throw new Error('userId and projectId are required to create a dictation token');
  }

  const expiresAtMs = Date.now() + ttlSeconds * 1000;
  const data = `${userId}:${projectId}:${expiresAtMs}`;
  const sig = createHmac('sha256', getDictationSigningSecret()).update(data).digest('hex');
  return `${data}:${sig}`;
}

/**
 * Verifies a short-lived HMAC-SHA256 signed dictation token.
 */
export function verifyDictationToken(token: string): VerifyDictationTokenResult {
  if (!token || typeof token !== 'string') {
    return { valid: false };
  }

  const parts = token.split(':');
  if (parts.length !== 4) {
    return { valid: false };
  }

  const [userId, projectId, expiresStr, providedSig] = parts;
  const expiresAtMs = Number(expiresStr);
  if (!userId || !projectId || Number.isNaN(expiresAtMs)) {
    return { valid: false };
  }

  const data = `${userId}:${projectId}:${expiresAtMs}`;
  const expectedSig = createHmac('sha256', getDictationSigningSecret()).update(data).digest('hex');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false };
  }

  if (Date.now() > expiresAtMs) {
    return { valid: false, expired: true, userId, projectId };
  }

  return { valid: true, userId, projectId, expired: false };
}
