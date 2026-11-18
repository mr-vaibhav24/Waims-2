import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultCertificateEngine } from '@waims/db';
import { GET as listRevocations, POST as issueCert } from './route';
import { GET as verifyCert } from './verify/[id]/route';
import { POST as revokeCert } from './[id]/revoke/route';

function makeReq(url: string, method: string, options?: { cookie?: string; body?: unknown }): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', '198.51.100.90');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/certificates (P5-T08 E2E)', () => {
  let superToken: string;
  let readerToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultCertificateEngine.reset();
    const suffix = `${seq}-${Date.now()}`;
    const regUser = async (prefix: string, role: 'super_admin' | 'reader') => {
      const email = `${prefix}-${suffix}@waims.org`;
      await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return login.sessionToken!;
    };

    superToken = await regUser('cert-sa', 'super_admin');
    readerToken = await regUser('cert-rd', 'reader');
  });

  it('issues Ed25519 Open Badges 3.0 certificate, verifies publicly (JSON/VC/HTML), and reflects revocation', async () => {
    const issueRes = await issueCert(
      makeReq('http://localhost:3000/api/certificates', 'POST', {
        cookie: superToken,
        body: {
          kind: 'qrate_verified_card',
          recipientUserId: 'u-77',
          recipientName: 'Priya Menon',
          awardTitle: 'Qrate Verified Research Publication',
          description: 'Assessor-confirmed Qrate score card for published chapter.',
          criteriaNarrative: 'Blinded three-run Qrate evaluation confirmed by human assessor.',
          qrateBand: 'A',
          qrateScore: 88
        }
      })
    );
    expect(issueRes.status).toBe(201);
    const { certificate } = await issueRes.json();

    // Public verification works without login
    const verifyRes = await verifyCert(
      makeReq(`http://localhost:3000/api/certificates/verify/${certificate.id}`, 'GET'),
      { params: Promise.resolve({ id: certificate.id }) }
    );
    expect(verifyRes.status).toBe(200);
    const verified = await verifyRes.json();
    expect(verified.verification.valid).toBe(true);
    expect(verified.verification.signatureVerified).toBe(true);

    // Printable HTML has sandbox CSP
    const htmlRes = await verifyCert(
      makeReq(`http://localhost:3000/api/certificates/verify/${certificate.id}?format=html`, 'GET'),
      { params: Promise.resolve({ id: certificate.id }) }
    );
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get('content-security-policy')).toContain('sandbox');

    // Reader cannot revoke -> 403
    const badRevoke = await revokeCert(
      makeReq(`http://localhost:3000/api/certificates/${certificate.id}/revoke`, 'POST', {
        cookie: readerToken,
        body: { reason: 'Unauthorized attempt' }
      }),
      { params: Promise.resolve({ id: certificate.id }) }
    );
    expect(badRevoke.status).toBe(403);

    // Admin revokes -> public verify immediately returns status='revoked'
    const revokeRes = await revokeCert(
      makeReq(`http://localhost:3000/api/certificates/${certificate.id}/revoke`, 'POST', {
        cookie: superToken,
        body: { reason: 'Superseded by updated Qrate assessment' }
      }),
      { params: Promise.resolve({ id: certificate.id }) }
    );
    expect(revokeRes.status).toBe(200);

    const postRevoke = await verifyCert(
      makeReq(`http://localhost:3000/api/certificates/verify/${certificate.id}`, 'GET'),
      { params: Promise.resolve({ id: certificate.id }) }
    );
    const postBody = await postRevoke.json();
    expect(postBody.verification.valid).toBe(false);
    expect(postBody.verification.status).toBe('revoked');

    const revListRes = await listRevocations(makeReq('http://localhost:3000/api/certificates', 'GET'));
    const revList = await revListRes.json();
    expect(revList.revocations).toHaveLength(1);
  });
});
