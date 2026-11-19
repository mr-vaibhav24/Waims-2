import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultCoverStudioStore } from '@waims/db';
import { GET as listCovers, POST as createCover } from './[id]/covers/route';
import { POST as uploadAsset } from './[id]/covers/upload/route';
import { POST as duplicateCover } from './[id]/covers/[designId]/duplicate/route';
import { POST as activateCover } from './[id]/covers/[designId]/activate/route';
import { POST as renderCover } from './[id]/covers/[designId]/render/route';
import { GET as getCoverAsset } from './[id]/covers/assets/[assetId]/route';

function signIn(name: string, email: string): { token: string; userId: string } {
  const { user } = defaultAuthEngine.register({
    name,
    email,
    password: 'Str0ng!Passw0rd#2026',
    role: 'author',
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

function makePng(width: number, height: number): string {
  const buf = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf.toString('base64');
}

describe('P2-T25b Cover Design Storage & Render HTTP API', () => {
  beforeEach(() => {
    defaultCoverStudioStore.clear();
  });

  it('uploads validated image, creates & duplicates designs, switches active cover, renders outputs, and enforces owner A01 404', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const owner = signIn('Author A', `cv-a-${s}@example.test`);
    const stranger = signIn('Author B', `cv-b-${s}@example.test`);
    const bookId = `book-${s}`;

    const upRes = await uploadAsset(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/upload`, {
        method: 'POST',
        token: owner.token,
        body: { filename: 'cover-bg.png', contentBase64: makePng(2100, 3000) },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(upRes.status).toBe(201);
    const { asset } = await upRes.json();
    expect(asset.meetsPrintDpi).toBe(true);

    const c1 = await createCover(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers`, {
        method: 'POST',
        token: owner.token,
        body: {
          name: 'Gold Edition',
          pageCount: 200,
          paperStock: 'cream_80gsm',
          layers: [
            { id: 'bg', kind: 'background_image', assetId: asset.id },
            { id: 't1', kind: 'title', text: 'History of Indian Science' },
          ],
        },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(c1.status).toBe(201);
    const { design: d1 } = await c1.json();
    expect(d1.geometry.spineWidthMm).toBe(11);

    const dup = await duplicateCover(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/${d1.id}/duplicate`, {
        method: 'POST',
        token: owner.token,
        body: { name: 'Navy Edition' },
      }),
      { params: Promise.resolve({ id: bookId, designId: d1.id }) }
    );
    expect(dup.status).toBe(201);
    const { design: d2 } = await dup.json();

    const act = await activateCover(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/${d2.id}/activate`, {
        method: 'POST',
        token: owner.token,
      }),
      { params: Promise.resolve({ id: bookId, designId: d2.id }) }
    );
    expect(act.status).toBe(200);

    // Stranger gets 404
    const peek = await listCovers(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers`, { token: stranger.token }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(peek.status).toBe(404);

    // Render returns ebook 1600x2560, thumbnail 400x640, and print PDF wrap
    const rend = await renderCover(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/${d2.id}/render`, {
        method: 'POST',
        token: owner.token,
      }),
      { params: Promise.resolve({ id: bookId, designId: d2.id }) }
    );
    expect(rend.status).toBe(200);
    const { render } = await rend.json();
    expect(render.ebookCover.widthPx).toBe(1600);
    expect(render.printWrap.spineWidthMm).toBe(11);

    // R8: Verify signed URL and direct image byte streaming
    expect(asset.signedUrl).toBeDefined();
    const assetUrl = new URL(`http://localhost${asset.signedUrl}`);
    const expires = assetUrl.searchParams.get('expires');
    const sig = assetUrl.searchParams.get('sig');

    // 1. Valid signed URL serves image bytes without user session (200)
    const signedRes = await getCoverAsset(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/assets/${asset.id}?expires=${expires}&sig=${sig}`),
      { params: Promise.resolve({ id: bookId, assetId: asset.id }) }
    );
    expect(signedRes.status).toBe(200);
    expect(signedRes.headers.get('content-type')).toBe('image/png');

    // 2. Tampered signature rejected (404)
    const badSigRes = await getCoverAsset(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/assets/${asset.id}?expires=${expires}&sig=deadbeef`),
      { params: Promise.resolve({ id: bookId, assetId: asset.id }) }
    );
    expect(badSigRes.status).toBe(404);

    // 3. Stranger without signature rejected (404)
    const strangerRes = await getCoverAsset(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/assets/${asset.id}`, {
        token: stranger.token,
      }),
      { params: Promise.resolve({ id: bookId, assetId: asset.id }) }
    );
    expect(strangerRes.status).toBe(404);

    // 4. Owner with session can load asset without signature (200)
    const ownerRes = await getCoverAsset(
      makeReq(`http://localhost/api/studio/books/${bookId}/covers/assets/${asset.id}`, {
        token: owner.token,
      }),
      { params: Promise.resolve({ id: bookId, assetId: asset.id }) }
    );
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.headers.get('content-type')).toBe('image/png');
  });
});
