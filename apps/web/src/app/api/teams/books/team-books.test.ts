import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuthEngine,
  defaultInstitutionEngine,
  defaultTeamBookEngine,
  EmailChannelAdapter
} from '@waims/db';
import { GET as listBooks, POST as createBook } from './route';
import { GET as getBook } from './[id]/route';
import { GET as getProgress } from './[id]/progress/route';
import { PATCH as patchChapter } from './[id]/chapters/[chapterId]/route';

function makeReq(
  url: string,
  method: string,
  options?: { cookie?: string; body?: unknown; ip?: string }
): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', options?.ip ?? '198.51.100.70');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/teams/books (P4-T03 E2E)', () => {
  let adminToken: string;
  let scholarAToken: string;
  let scholarAId: string;
  let scholarBToken: string;
  let scholarBId: string;
  let institutionId: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultTeamBookEngine.reset();
    defaultInstitutionEngine.reset();
    EmailChannelAdapter.reset();

    const suffix = `${seq}-${Date.now()}`;
    const regUser = async (prefix: string, role: 'institution_admin' | 'institution_member') => {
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

    const admin = await regUser('tb-dean', 'institution_admin');
    const sA = await regUser('tb-scholara', 'institution_member');
    const sB = await regUser('tb-scholarb', 'institution_member');

    adminToken = admin.token;
    scholarAToken = sA.token;
    scholarAId = sA.id;
    scholarBToken = sB.token;
    scholarBId = sB.id;

    const inst = defaultInstitutionEngine.createInstitution({
      name: 'Institute of Research',
      domain: 'uni.edu',
      contactEmail: admin.email,
      billingOwnerId: admin.id
    });
    defaultInstitutionEngine.verifyDomain(inst.id);
    institutionId = inst.id;

    defaultInstitutionEngine.inviteFacultyMember({
      institutionId,
      userId: sA.id,
      userEmail: sA.email,
      userName: 'Scholar A'
    });
    defaultInstitutionEngine.inviteFacultyMember({
      institutionId,
      userId: sB.id,
      userEmail: sB.email,
      userName: 'Scholar B'
    });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await listBooks(makeReq('http://localhost:3000/api/teams/books', 'GET'));
    expect(res.status).toBe(401);
  });

  it('creates 3-chapter team book, assigns, enforces A01 member isolation, submits, approves, and reports progress', async () => {
    const createRes = await createBook(
      makeReq('http://localhost:3000/api/teams/books', 'POST', {
        cookie: adminToken,
        body: {
          institutionId,
          title: 'Biomedical Sensors Anthology',
          theme: 'Biomedical Engineering',
          totalPlannedPages: 90,
          chapters: [
            { title: 'Optical Biosensors', targetPages: 30, assigneeId: scholarAId },
            { title: 'Electrochemical Arrays', targetPages: 30, assigneeId: scholarBId },
            { title: 'Signal Calibration', targetPages: 30 }
          ]
        }
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const bookId = created.book.id as string;
    const ch1Id = created.book.chapters[0].id as string;
    const ch2Id = created.book.chapters[1].id as string;
    const ch3Id = created.book.chapters[2].id as string;

    // Scholar A sees only chapter 1
    const aBookRes = await getBook(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}`, 'GET', { cookie: scholarAToken }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(aBookRes.status).toBe(200);
    const aBook = await aBookRes.json();
    expect(aBook.book.chapters).toHaveLength(1);
    expect(aBook.book.chapters[0].id).toBe(ch1Id);

    // Scholar A cannot touch chapter 2 -> 403
    const forbidden = await patchChapter(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}/chapters/${ch2Id}`, 'PATCH', {
        cookie: scholarAToken,
        body: { action: 'update_work', status: 'writing' }
      }),
      { params: Promise.resolve({ id: bookId, chapterId: ch2Id }) }
    );
    expect(forbidden.status).toBe(403);

    // Assign ch3 to Scholar B
    const assignRes = await patchChapter(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}/chapters/${ch3Id}`, 'PATCH', {
        cookie: adminToken,
        body: { action: 'assign', assigneeId: scholarBId }
      }),
      { params: Promise.resolve({ id: bookId, chapterId: ch3Id }) }
    );
    expect(assignRes.status).toBe(200);

    // Submit & approve ch1
    const sub1 = await patchChapter(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}/chapters/${ch1Id}`, 'PATCH', {
        cookie: scholarAToken,
        body: { action: 'update_work', status: 'submitted', actualPages: 32 }
      }),
      { params: Promise.resolve({ id: bookId, chapterId: ch1Id }) }
    );
    expect(sub1.status).toBe(200);

    const app1 = await patchChapter(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}/chapters/${ch1Id}`, 'PATCH', {
        cookie: adminToken,
        body: { action: 'review', decision: 'approved' }
      }),
      { params: Promise.resolve({ id: bookId, chapterId: ch1Id }) }
    );
    expect(app1.status).toBe(200);

    // Check progress endpoint
    const progRes = await getProgress(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}/progress`, 'GET', { cookie: adminToken }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(progRes.status).toBe(200);
    const prog = await progRes.json();
    expect(prog.progress.approvedChapters).toBe(1);
    expect(prog.progress.readyForSubmission).toBe(false);
    expect(prog.progress.totalActualPages).toBe(32);

    // Scholar B cannot call admin progress view -> 403
    const forbiddenProg = await getProgress(
      makeReq(`http://localhost:3000/api/teams/books/${bookId}/progress`, 'GET', { cookie: scholarBToken }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(forbiddenProg.status).toBe(403);
  });
});
