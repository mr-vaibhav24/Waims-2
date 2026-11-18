import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAcceptanceCertificateStore, defaultAuthEngine } from '@waims/db';
import { POST as issueCert } from '../admin/certificates/acceptance/route';
import { POST as revokeCert } from '../admin/certificates/acceptance/[regNo]/revoke/route';
import { GET as verifyCert } from '../certificates/acceptance/verify/[regNo]/route';
import { GET as listOwn } from './certificates/acceptance/route';
import { GET as downloadPdf } from './certificates/acceptance/[regNo]/pdf/route';
import { GET as getAssets } from './certificates/acceptance/[regNo]/assets/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'senior_editor' | 'admin'
): { token: string; userId: string } {
  const { user } = defaultAuthEngine.register({
    name,
    email,
    password: 'Str0ng!Passw0rd#2026',
    role,
  });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('login failed');
  return { token: res.sessionToken, userId: user.id };
}

function makeReq(
  url: string,
  init: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('P2-T24 Acceptance Certificate HTTP API', () => {
  beforeEach(() => {
    defaultAcceptanceCertificateStore.clear();
  });

  it('issues non-guessable cert on approval, enforces A01 studio download, verifies publicly without PII, and revokes', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const author = signIn('Author One', `ac-a-${s}@example.test`, 'author');
    const stranger = signIn('Stranger', `ac-s-${s}@example.test`, 'author');
    const senior = signIn('Senior Ed', `ac-sr-${s}@example.test`, 'senior_editor');
    const admin = signIn('Admin', `ac-ad-${s}@example.test`, 'admin');

    // Author cannot self-issue -> 403
    expect(
      (
        await issueCert(
          makeReq('http://localhost/api/admin/certificates/acceptance', {
            method: 'POST',
            token: author.token,
            body: {
              submissionId: 'sub-1',
              publicationId: 'pub-1',
              title: 'Self Issue Attempt',
              workType: 'book',
              authors: [{ userId: author.userId, name: 'Author One' }],
            },
          })
        )
      ).status
    ).toBe(403);

    // Senior editor issues acceptance certificate without ISBN/DOI
    const issuedRes = await issueCert(
      makeReq('http://localhost/api/admin/certificates/acceptance', {
        method: 'POST',
        token: senior.token,
        body: {
          submissionId: 'sub-1',
          publicationId: 'pub-1',
          title: 'Renewable Grids of Western India',
          workType: 'book',
          authors: [{ userId: author.userId, name: 'Author One', email: `ac-a-${s}@example.test` }],
          approvingRole: 'Senior Editor, WAIMS',
        },
      })
    );
    expect(issuedRes.status).toBe(201);
    const { certificate } = await issuedRes.json();
    const regNo = certificate.registrationNumber as string;

    // Stranger cannot download author's PDF or assets -> 404
    const strangerPdf = await downloadPdf(
      makeReq(`http://localhost/api/studio/certificates/acceptance/${regNo}/pdf`, {
        token: stranger.token,
      }),
      { params: Promise.resolve({ regNo }) }
    );
    expect(strangerPdf.status).toBe(404);

    // Author lists & downloads PDF + share cards + cover seal
    const ownList = await listOwn(
      makeReq('http://localhost/api/studio/certificates/acceptance', { token: author.token })
    );
    expect((await ownList.json()).certificates).toHaveLength(1);

    const pdfRes = await downloadPdf(
      makeReq(`http://localhost/api/studio/certificates/acceptance/${regNo}/pdf`, {
        token: author.token,
      }),
      { params: Promise.resolve({ regNo }) }
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get('content-type')).toBe('application/pdf');

    const assetsRes = await getAssets(
      makeReq(`http://localhost/api/studio/certificates/acceptance/${regNo}/assets`, {
        token: author.token,
      }),
      { params: Promise.resolve({ regNo }) }
    );
    expect(assetsRes.status).toBe(200);
    expect((await assetsRes.json()).assets.coverSealSvg).toContain(regNo);

    // Public verify works unauthenticated & leaks zero email PII
    const verifyRes = await verifyCert(
      makeReq(`http://localhost/api/certificates/acceptance/verify/${regNo}`),
      { params: Promise.resolve({ regNo }) }
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = await verifyRes.json();
    expect(verifyBody.verification.valid).toBe(true);
    expect(JSON.stringify(verifyBody)).not.toContain(`ac-a-${s}@example.test`);

    // Admin revokes -> verify reports valid: false
    const revRes = await revokeCert(
      makeReq(`http://localhost/api/admin/certificates/acceptance/${regNo}/revoke`, {
        method: 'POST',
        token: admin.token,
        body: { reason: 'Retracted due to duplicate submission' },
      }),
      { params: Promise.resolve({ regNo }) }
    );
    expect(revRes.status).toBe(200);

    const verifyAfter = await verifyCert(
      makeReq(`http://localhost/api/certificates/acceptance/verify/${regNo}`),
      { params: Promise.resolve({ regNo }) }
    );
    expect((await verifyAfter.json()).verification.valid).toBe(false);
  });
});
