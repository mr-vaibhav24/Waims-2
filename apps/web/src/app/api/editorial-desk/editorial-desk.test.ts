import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuthEngine,
  defaultEditorialDeskEngine,
  defaultEditorProfileStore,
} from '@waims/db';
import { GET as listTickets, POST as createTicket } from './tickets/route';
import { GET as getTicket } from './tickets/[id]/route';
import { POST as recordDecision } from './tickets/[id]/decision/route';
import { GET as getMyQueue } from './my-queue/route';
import { GET as getBoard } from '../admin/editorial-desk/board/route';
import { GET as getWorkload } from '../admin/editorial-desk/workload/route';
import { POST as reassignTicket } from '../admin/editorial-desk/tickets/[id]/reassign/route';
import { PUT as updateRoutingRule } from '../admin/editorial-desk/routing-rules/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'junior_editor' | 'senior_editor' | 'admin'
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

describe('P2-T21 Editorial Desk HTTP API Routes', () => {
  beforeEach(() => {
    defaultEditorialDeskEngine.clear();
    defaultEditorProfileStore.clear();
  });

  it('enforces A01 isolation, auto-routes books junior -> senior, requires reason on reassign, and serves board/workload', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const author = signIn('Author One', `desk-a-${s}@example.test`, 'author');
    const junior1 = signIn('Ram', `desk-jr1-${s}@example.test`, 'junior_editor');
    const junior2 = signIn('Shyam', `desk-jr2-${s}@example.test`, 'junior_editor');
    const senior1 = signIn('Priya', `desk-sr1-${s}@example.test`, 'senior_editor');
    const admin = signIn('Admin', `desk-ad-${s}@example.test`, 'admin');

    await defaultEditorProfileStore.upsertProfile(
      { userId: junior1.userId, displayName: 'Ram', email: `desk-jr1-${s}@example.test`, tier: 'junior', languages: ['en'], weeklyCapacityPoints: 20 },
      admin.userId
    );
    await defaultEditorProfileStore.upsertProfile(
      { userId: junior2.userId, displayName: 'Shyam', email: `desk-jr2-${s}@example.test`, tier: 'junior', languages: ['en'], weeklyCapacityPoints: 20 },
      admin.userId
    );
    await defaultEditorProfileStore.upsertProfile(
      { userId: senior1.userId, displayName: 'Priya', email: `desk-sr1-${s}@example.test`, tier: 'senior', languages: ['en'], weeklyCapacityPoints: 20 },
      admin.userId
    );

    // Author submits book -> auto-assigned to junior1 or junior2
    const createRes = await createTicket(
      makeReq('http://localhost/api/editorial-desk/tickets', {
        method: 'POST',
        token: author.token,
        body: {
          submissionId: 'sub-1',
          publicationId: 'pub-1',
          title: 'Modern Indian Jurisprudence',
          workType: 'book',
          language: 'en',
        },
      })
    );
    expect(createRes.status).toBe(201);
    const { ticket } = await createRes.json();
    expect(ticket.column).toBe('junior_review');

    const assignedJunior = ticket.assignedEditorId === junior1.userId ? junior1 : junior2;
    const unassignedJunior = ticket.assignedEditorId === junior1.userId ? junior2 : junior1;

    // Unassigned junior cannot view ticket -> 404 (A01)
    const peek = await getTicket(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticket.id}`, {
        token: unassignedJunior.token,
      }),
      { params: Promise.resolve({ id: ticket.id }) }
    );
    expect(peek.status).toBe(404);

    // Assigned junior sees it in my-queue
    const myQueue = await getMyQueue(
      makeReq('http://localhost/api/editorial-desk/my-queue', { token: assignedJunior.token })
    );
    expect(myQueue.status).toBe(200);
    expect((await myQueue.json()).tickets).toHaveLength(1);

    // Reassign requires admin + mandatory reason (403 for junior, 400 for empty reason, 200 for admin)
    const badRoleReassign = await reassignTicket(
      makeReq(`http://localhost/api/admin/editorial-desk/tickets/${ticket.id}/reassign`, {
        method: 'POST',
        token: assignedJunior.token,
        body: { toEditorId: unassignedJunior.userId, reason: 'Try reassign' },
      }),
      { params: Promise.resolve({ id: ticket.id }) }
    );
    expect(badRoleReassign.status).toBe(403);

    const noReasonReassign = await reassignTicket(
      makeReq(`http://localhost/api/admin/editorial-desk/tickets/${ticket.id}/reassign`, {
        method: 'POST',
        token: admin.token,
        body: { toEditorId: unassignedJunior.userId, reason: '' },
      }),
      { params: Promise.resolve({ id: ticket.id }) }
    );
    expect(noReasonReassign.status).toBe(400);

    const goodReassign = await reassignTicket(
      makeReq(`http://localhost/api/admin/editorial-desk/tickets/${ticket.id}/reassign`, {
        method: 'POST',
        token: admin.token,
        body: { toEditorId: unassignedJunior.userId, reason: 'Balancing legal domain workload' },
      }),
      { params: Promise.resolve({ id: ticket.id }) }
    );
    expect(goodReassign.status).toBe(200);

    // Newly assigned junior approves -> advances to senior_review (senior1)
    const jrApprove = await recordDecision(
      makeReq(`http://localhost/api/editorial-desk/tickets/${ticket.id}/decision`, {
        method: 'POST',
        token: unassignedJunior.token,
        body: { decision: 'approve', note: 'Ready for senior sign-off' },
      }),
      { params: Promise.resolve({ id: ticket.id }) }
    );
    expect(jrApprove.status).toBe(200);
    expect((await jrApprove.json()).ticket.column).toBe('senior_review');

    // Admin board + workload + routing rule update all work; author blocked from board (403)
    expect(
      (await getBoard(makeReq('http://localhost/api/admin/editorial-desk/board', { token: author.token }))).status
    ).toBe(403);

    const boardRes = await getBoard(
      makeReq('http://localhost/api/admin/editorial-desk/board?workType=book', { token: admin.token })
    );
    expect(boardRes.status).toBe(200);
    expect((await boardRes.json()).columns.senior_review).toHaveLength(1);

    const workloadRes = await getWorkload(
      makeReq('http://localhost/api/admin/editorial-desk/workload', { token: admin.token })
    );
    expect(workloadRes.status).toBe(200);
    expect((await workloadRes.json()).workload).toHaveLength(3);

    const ruleRes = await updateRoutingRule(
      makeReq('http://localhost/api/admin/editorial-desk/routing-rules', {
        method: 'PUT',
        token: admin.token,
        body: {
          workType: 'white_paper',
          stages: ['junior_review', 'senior_review'],
          weightPoints: 4,
          slaWorkingDaysByStage: { junior_review: 5, senior_review: 3 },
        },
      })
    );
    expect(ruleRes.status).toBe(200);

    const authorTickets = await listTickets(
      makeReq('http://localhost/api/editorial-desk/tickets', { token: author.token })
    );
    expect((await authorTickets.json()).tickets).toHaveLength(1);
  });
});
