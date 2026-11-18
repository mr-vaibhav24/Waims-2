import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultNominationsEngine, EmailChannelAdapter } from '@waims/db';
import { POST as createNomination } from './route';
import { PATCH as shortlistNomination } from './[id]/shortlist/route';
import { POST as scoreNomination } from './[id]/scores/route';
import { POST as juryAction } from './jury/route';
import { GET as getTransparency } from './transparency/route';

function makeReq(url: string, method: string, options?: { cookie?: string; body?: unknown }): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', '198.51.100.85');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/nominations (P5-T06 E2E)', () => {
  let superToken: string;
  let jurorToken: string;
  let jurorId: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultNominationsEngine.reset();
    EmailChannelAdapter.reset();

    const suffix = `${seq}-${Date.now()}`;
    const regUser = async (prefix: string, role: 'super_admin' | 'qrate_assessor') => {
      const email = `${prefix}-${suffix}@waims.org`;
      const reg = await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return { id: reg.user.id, token: login.sessionToken! };
    };

    superToken = (await regUser('nom-sa', 'super_admin')).token;
    const juror = await regUser('nom-juror', 'qrate_assessor');
    jurorToken = juror.token;
    jurorId = juror.id;
  });

  it('runs E2E shortlist -> free nomination email -> COI + jury score -> derived winner -> public transparency', async () => {
    const catRes = await createNomination(
      makeReq('http://localhost:3000/api/nominations', 'POST', {
        cookie: superToken,
        body: {
          kind: 'category',
          eventId: 'evt-awards',
          title: 'Distinguished Fellow in AI Ethics',
          recognitionType: 'distinguished_fellow',
          criteriaText: 'Awarded strictly on peer-reviewed Qrate score and named jury evaluation.',
          minQrateScore: 80
        }
      })
    );
    expect(catRes.status).toBe(201);
    const { category } = await catRes.json();

    const candRes = await createNomination(
      makeReq('http://localhost:3000/api/nominations', 'POST', {
        cookie: superToken,
        body: {
          eventId: 'evt-awards',
          categoryId: category.id,
          nomineeUserId: 'author-99',
          nomineeName: 'Kavita Deshmukh',
          nomineeEmail: 'kavita@uni.edu',
          publicationId: 'pub-99',
          publicationTitle: 'Transparent Governance for Public LLMs',
          stream: 'Computer Science',
          topic: 'AI Ethics',
          qrateScore: 92,
          publishedAt: '2026-07-10T00:00:00Z'
        }
      })
    );
    expect(candRes.status).toBe(201);
    const { nomination } = await candRes.json();

    const shortRes = await shortlistNomination(
      makeReq(`http://localhost:3000/api/nominations/${nomination.id}/shortlist`, 'PATCH', {
        cookie: superToken
      }),
      { params: Promise.resolve({ id: nomination.id }) }
    );
    expect(shortRes.status).toBe(200);

    const assignRes = await juryAction(
      makeReq('http://localhost:3000/api/nominations/jury', 'POST', {
        cookie: superToken,
        body: {
          eventId: 'evt-awards',
          userId: jurorId,
          fullName: 'Prof. N. Rao',
          affiliation: 'IISc Bengaluru',
          assignedCategoryIds: [category.id]
        }
      })
    );
    expect(assignRes.status).toBe(201);

    const coiRes = await juryAction(
      makeReq('http://localhost:3000/api/nominations/jury', 'POST', {
        cookie: jurorToken,
        body: { action: 'coi', nominationId: nomination.id, hasConflict: false }
      })
    );
    expect(coiRes.status).toBe(200);

    const scoreRes = await scoreNomination(
      makeReq(`http://localhost:3000/api/nominations/${nomination.id}/scores`, 'POST', {
        cookie: jurorToken,
        body: { originality: 95, rigor: 92, impact: 90 }
      }),
      { params: Promise.resolve({ id: nomination.id }) }
    );
    expect(scoreRes.status).toBe(200);

    const winRes = await juryAction(
      makeReq('http://localhost:3000/api/nominations/jury', 'POST', {
        cookie: superToken,
        body: { action: 'derive_winners', categoryId: category.id, winnerCount: 1 }
      })
    );
    expect(winRes.status).toBe(200);

    // Public transparency endpoint (no auth needed)
    const transRes = await getTransparency(
      makeReq('http://localhost:3000/api/nominations/transparency?eventId=evt-awards', 'GET')
    );
    expect(transRes.status).toBe(200);
    const trans = await transRes.json();
    expect(trans.paymentRequired).toBe(false);
    expect(trans.categories[0].winnerCount).toBe(1);
    expect(trans.categories[0].namedJury[0].fullName).toBe('Prof. N. Rao');
  });
});
