import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuthEngine,
  defaultInstitutionEngine,
  defaultTeamBookSubmissionEngine,
  EmailChannelAdapter
} from '@waims/db';
import { GET as listSubmissions, POST as submitBook } from './route';
import { PATCH as recordDecision } from './[id]/decision/route';

function makeReq(url: string, method: string, options?: { cookie?: string; body?: unknown }): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', '198.51.100.75');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/teams/book-submissions (P4-T05 E2E)', () => {
  let instAdminToken: string;
  let waimsAdminToken: string;
  let institutionId: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultTeamBookSubmissionEngine.reset();
    defaultInstitutionEngine.reset();
    EmailChannelAdapter.reset();

    const suffix = `${seq}-${Date.now()}`;
    const regUser = async (prefix: string, role: 'institution_admin' | 'super_admin') => {
      const email = `${prefix}-${suffix}@uni.edu`;
      const reg = await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return { id: reg.user.id, email, token: login.sessionToken! };
    };

    const instAdmin = await regUser('tbs-dean', 'institution_admin');
    const waimsAdmin = await regUser('tbs-super', 'super_admin');
    instAdminToken = instAdmin.token;
    waimsAdminToken = waimsAdmin.token;

    const inst = defaultInstitutionEngine.createInstitution({
      name: 'Central Research University',
      domain: 'uni.edu',
      contactEmail: instAdmin.email,
      billingOwnerId: instAdmin.id
    });
    defaultInstitutionEngine.verifyDomain(inst.id);
    institutionId = inst.id;
  });

  it('rejects unapproved chapters with 409 and completes submit -> WAIMS accept E2E', async () => {
    const blockedRes = await submitBook(
      makeReq('http://localhost:3000/api/teams/book-submissions', 'POST', {
        cookie: instAdminToken,
        body: {
          teamBookId: 'tb-200',
          institutionId,
          bookTitle: 'Data Systems 2026',
          theme: 'Computer Science',
          chapters: [
            { chapterId: 'c1', chapterNumber: 1, title: 'Storage', authorId: 'a1', pageCount: 25, institutionApproved: true },
            { chapterId: 'c2', chapterNumber: 2, title: 'Indexing', authorId: 'a2', pageCount: 30, institutionApproved: false }
          ]
        }
      })
    );
    expect(blockedRes.status).toBe(409);

    const okRes = await submitBook(
      makeReq('http://localhost:3000/api/teams/book-submissions', 'POST', {
        cookie: instAdminToken,
        body: {
          teamBookId: 'tb-200',
          institutionId,
          bookTitle: 'Data Systems 2026',
          theme: 'Computer Science',
          chapters: [
            { chapterId: 'c1', chapterNumber: 1, title: 'Storage', authorId: 'a1', pageCount: 25, institutionApproved: true },
            { chapterId: 'c2', chapterNumber: 2, title: 'Indexing', authorId: 'a2', pageCount: 30, institutionApproved: true }
          ]
        }
      })
    );
    expect(okRes.status).toBe(201);
    const created = await okRes.json();
    const subId = created.submission.id as string;
    expect(created.submission.proofreadingIncluded).toBe(true);

    // Institution admin cannot approve own submission -> 403
    const selfDecide = await recordDecision(
      makeReq(`http://localhost:3000/api/teams/book-submissions/${subId}/decision`, 'PATCH', {
        cookie: instAdminToken,
        body: { status: 'accepted' }
      }),
      { params: Promise.resolve({ id: subId }) }
    );
    expect(selfDecide.status).toBe(403);

    // WAIMS Super Admin accepts
    const acceptRes = await recordDecision(
      makeReq(`http://localhost:3000/api/teams/book-submissions/${subId}/decision`, 'PATCH', {
        cookie: waimsAdminToken,
        body: { status: 'accepted', notes: 'Approved for Qrate & publication' }
      }),
      { params: Promise.resolve({ id: subId }) }
    );
    expect(acceptRes.status).toBe(200);
    const accepted = await acceptRes.json();
    expect(accepted.submission.status).toBe('accepted');

    const listRes = await listSubmissions(
      makeReq('http://localhost:3000/api/teams/book-submissions', 'GET', { cookie: instAdminToken })
    );
    expect(listRes.status).toBe(200);
    const listed = await listRes.json();
    expect(listed.submissions).toHaveLength(1);
    expect(listed.submissions[0].status).toBe('accepted');
  });
});
