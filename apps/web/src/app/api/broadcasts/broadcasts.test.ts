import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultBroadcastEngine, EmailChannelAdapter } from '@waims/db';
import { POST as createRequest } from './route';
import { GET as getRequest, PATCH as advanceStage } from './[id]/route';
import { POST as genQuestions, PUT as editQuestions } from './[id]/questions/route';

function makeReq(url: string, method: string, options?: { cookie?: string; body?: unknown }): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', '198.51.100.140');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/broadcasts (P5-T02 E2E)', () => {
  let authorToken: string;
  let mediaToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultBroadcastEngine.reset();
    EmailChannelAdapter.reset();
    const suffix = `${seq}-${Date.now()}`;

    const reg = async (prefix: string, role: 'author' | 'broadcast_media') => {
      const email = `${prefix}-${suffix}@uni.edu`;
      await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return login.sessionToken!;
    };

    authorToken = await reg('bc-author', 'author');
    mediaToken = await reg('bc-media', 'broadcast_media');
  });

  it('enforces Qrate eligibility (403), generates AI questions, versions edits, and schedules broadcast', async () => {
    const lowRes = await createRequest(
      makeReq('http://localhost:3000/api/broadcasts', 'POST', {
        cookie: authorToken,
        body: {
          publicationId: 'p1',
          publicationTitle: 'Low Band Study',
          publicationSummary: 'A study summary longer than twenty characters.',
          qrateBand: 'B',
          qrateScore: 68,
          qrateAssessorConfirmed: true,
          topic: 'Materials',
          preferredFormat: 'online',
          availabilityNotes: 'Mornings IST'
        }
      })
    );
    expect(lowRes.status).toBe(403);

    const okRes = await createRequest(
      makeReq('http://localhost:3000/api/broadcasts', 'POST', {
        cookie: authorToken,
        body: {
          publicationId: 'p2',
          publicationTitle: 'Urban Heat Mitigation',
          publicationSummary: 'Longitudinal study of reflective roofs and urban tree canopies across 12 cities.',
          qrateBand: 'A',
          qrateScore: 86,
          qrateAssessorConfirmed: true,
          topic: 'Urban Climate',
          preferredFormat: 'online',
          availabilityNotes: 'Fridays 3-6pm IST'
        }
      })
    );
    expect(okRes.status).toBe(201);
    const { request: bcReq } = await okRes.json();

    // Author cannot generate questions (media team only -> 403)
    const badGen = await genQuestions(
      makeReq(`http://localhost:3000/api/broadcasts/${bcReq.id}/questions`, 'POST', { cookie: authorToken }),
      { params: Promise.resolve({ id: bcReq.id }) }
    );
    expect(badGen.status).toBe(403);

    // Unrelated author gets 404 on private broadcast request (A01)
    const otherEmail = `bc-other-${Date.now()}@uni.edu`;
    await defaultAuthEngine.register({
      email: otherEmail,
      password: 'Password123!',
      name: 'Other Author',
      role: 'author'
    });
    const otherLogin = await defaultAuthEngine.login({ email: otherEmail, password: 'Password123!' });
    const otherGet = await getRequest(
      makeReq(`http://localhost:3000/api/broadcasts/${bcReq.id}`, 'GET', { cookie: otherLogin.sessionToken! }),
      { params: Promise.resolve({ id: bcReq.id }) }
    );
    expect(otherGet.status).toBe(404);

    // Media team generates 10 questions via AI Gateway mock
    defaultBroadcastEngine.setAiGatewayCaller(async () =>
      Array.from({ length: 10 }, (_, i) => `Urban climate interview question ${i + 1}?`)
    );
    const genRes = await genQuestions(
      makeReq(`http://localhost:3000/api/broadcasts/${bcReq.id}/questions`, 'POST', { cookie: mediaToken }),
      { params: Promise.resolve({ id: bcReq.id }) }
    );
    expect(genRes.status).toBe(201);

    const editRes = await editQuestions(
      makeReq(`http://localhost:3000/api/broadcasts/${bcReq.id}/questions`, 'PUT', {
        cookie: mediaToken,
        body: {
          questions: Array.from({ length: 8 }, (_, i) => `Final edited question ${i + 1}?`),
          notes: 'Approved by producer'
        }
      }),
      { params: Promise.resolve({ id: bcReq.id }) }
    );
    expect(editRes.status).toBe(200);
    expect((await editRes.json()).version.version).toBe(2);

    const schedRes = await advanceStage(
      makeReq(`http://localhost:3000/api/broadcasts/${bcReq.id}`, 'PATCH', {
        cookie: mediaToken,
        body: { stage: 'scheduled', scheduledBookingId: 'bk-900' }
      }),
      { params: Promise.resolve({ id: bcReq.id }) }
    );
    expect(schedRes.status).toBe(200);
    expect((await schedRes.json()).request.stage).toBe('scheduled');
  });
});
