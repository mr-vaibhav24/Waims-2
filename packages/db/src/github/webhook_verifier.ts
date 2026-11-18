import crypto from 'node:crypto';

/**
 * Validates GitHub Webhook HMAC-SHA256 signature (X-Hub-Signature-256).
 * Follows OWASP A02/A08 constant-time comparison to prevent timing attacks.
 */
export function verifyGitHubWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null | undefined,
  webhookSecret: string
): boolean {
  if (!signatureHeader || !webhookSecret) {
    return false;
  }

  // GitHub sends format: "sha256=<hex_digest>"
  if (!signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const expectedSignatureHex = signatureHeader.slice(7);
  const hmac = crypto.createHmac('sha256', webhookSecret);
  hmac.update(typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody);
  const actualSignatureHex = hmac.digest('hex');

  const expectedBuffer = Buffer.from(expectedSignatureHex, 'utf8');
  const actualBuffer = Buffer.from(actualSignatureHex, 'utf8');

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

