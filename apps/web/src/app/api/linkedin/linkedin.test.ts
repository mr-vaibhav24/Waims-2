import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { AppError } from '@waims/types';
import { defaultAuthEngine, defaultLinkedInPostEngine } from '@waims/db';
import { GET as listPosts, POST as createPost } from './posts/route';
import {
  GET as getPost,
  PATCH as editPost,
  POST as markShared
} from './posts/[id]/route';
import { GET as getCard } from './posts/[id]/card/route';

async function createSessionCookie(email: string, name: string, role: 'author' | 'admin' = 'author'): Promise<string> {
  try {
    defaultAuthEngine.register({ email, name, password: 'StrongPassword123!', role });
  } catch {
    // already registered
  }
  const loginRes = defaultAuthEngine.login({ email, password: 'StrongPassword123!' });
  if (!loginRes.success || !loginRes.sessionToken) {
    throw new Error(`Test login failed for ${email}: ${loginRes.error ?? 'unknown'}`);
  }
  return loginRes.sessionToken;
}

function makeRequest(url: string, options: { method?: string; token?: string; body?: unknown } = {}): NextRequest {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.token) {
    headers.set('cookie', `waims_session=${options.token}`);
  }
  return new NextRequest(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('P5-T01 LinkedIn Post API Routes', () => {
  beforeEach(() => {
    defaultLinkedInPostEngine.clearForTesting();
  });

  afterEach(() => {
    defaultLinkedInPostEngine.resetAiGatewayCaller();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await listPosts(makeRequest('http://localhost:3000/api/linkedin/posts'));
    expect(res.status).toBe(401);
  });

  it('returns 503 when AI Gateway is unavailable (fail-closed)', async () => {
    const token = await createSessionCookie('li-fail@waims.test', 'Dr. Fail Closed');
    defaultLinkedInPostEngine.setAiGatewayCaller(async () => {
      throw new AppError('AI Gateway unavailable', 503, 'AI_GATEWAY_UNAVAILABLE');
    });

    const res = await createPost(
      makeRequest('http://localhost:3000/api/linkedin/posts', {
        method: 'POST',
        token,
        body: {
          publicationId: 'pub-fail',
          publicationSlug: 'public-finance-india',
          title: 'Public Finance in India',
          summary: 'A longitudinal assessment of municipal revenue models.',
          authorName: 'Dr. Fail Closed',
          language: 'en'
        }
      })
    );
    expect(res.status).toBe(503);
  });

  it('supports generate -> edit -> SVG share card -> mark shared and enforces A01 ownership', async () => {
    const ownerToken = await createSessionCookie('li-owner@waims.test', 'Dr. Asha Iyer');
    const otherToken = await createSessionCookie('li-other@waims.test', 'Dr. Other Author');

    defaultLinkedInPostEngine.setAiGatewayCaller(async () => ({
      variants: [
        {
          tone: 'scholarly',
          hook: 'Our peer-reviewed monograph on Hindi literature is now live on WAIMS.',
          summary: 'Explores contemporary Hindi prose traditions across university curricula.',
          hashtags: ['#HindiLiterature', '#WAIMS']
        },
        {
          tone: 'accessible',
          hook: 'Excited to share our new bilingual book!',
          summary: 'Available now with open summary and Qrate card.',
          hashtags: ['#AcademicPublishing', '#India']
        }
      ]
    }));

    const createRes = await createPost(
      makeRequest('http://localhost:3000/api/linkedin/posts', {
        method: 'POST',
        token: ownerToken,
        body: {
          publicationId: 'pub-hi-1',
          publicationSlug: 'hindi-prose-traditions',
          title: 'Modern Hindi Prose Traditions',
          hindiTitle: 'आधुनिक हिंदी गद्य परंपरा',
          summary: 'A scholarly study of post-independence Hindi literary movements.',
          authorName: 'Dr. Asha Iyer',
          institution: 'University of Delhi',
          language: 'bilingual',
          qrateGrade: 'A+',
          qrateScore: 95,
          qrateConfirmed: true
        }
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    expect(createdJson.post.variants).toHaveLength(2);
    const postId = createdJson.post.id as string;

    // Cross-author GET returns 403
    const forbiddenRes = await getPost(
      makeRequest(`http://localhost:3000/api/linkedin/posts/${postId}`, { token: otherToken }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // Edit text
    const editRes = await editPost(
      makeRequest(`http://localhost:3000/api/linkedin/posts/${postId}`, {
        method: 'PATCH',
        token: ownerToken,
        body: {
          selectedVariantIndex: 2,
          editedText: 'Edited LinkedIn post celebrating our bilingual publication on WAIMS!'
        }
      }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(editRes.status).toBe(200);
    const editedJson = await editRes.json();
    expect(editedJson.post.editedText).toContain('Edited LinkedIn post');

    // Fetch SVG OG share card
    const cardRes = await getCard(
      makeRequest(`http://localhost:3000/api/linkedin/posts/${postId}/card`, { token: ownerToken }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(cardRes.status).toBe(200);
    expect(cardRes.headers.get('content-type')).toContain('image/svg+xml');
    const svgText = await cardRes.text();
    expect(svgText).toContain('आधुनिक हिंदी गद्य परंपरा');
    expect(svgText).toContain('QRATE A+ · 95/100');

    // Mark shared checkpoint
    const shareRes = await markShared(
      makeRequest(`http://localhost:3000/api/linkedin/posts/${postId}`, {
        method: 'POST',
        token: ownerToken,
        body: { note: 'Shared via 1-click LinkedIn button' }
      }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(shareRes.status).toBe(200);
    const sharedJson = await shareRes.json();
    expect(sharedJson.post.status).toBe('shared');
    expect(sharedJson.post.checkpointCompleted).toBe(true);
  });
});
