import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultDownloadsPrintStore } from '@waims/db';
import { GET as getDownloadOptions } from './[id]/downloads/options/route';
import { GET as downloadFormat } from './[id]/downloads/[format]/route';
import { PATCH as toggleDownload } from '../studio/books/[id]/download-settings/route';
import { POST as runPreflight } from '../studio/books/[id]/print/preflight/route';
import { POST as generatePrint } from '../studio/books/[id]/print/generate/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'reader' | 'admin'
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

describe('P2-T26 Downloads & Print-Ready PDF/X HTTP API', () => {
  beforeEach(() => {
    defaultDownloadsPrintStore.clear();
  });

  it('enforces download entitlements, rejects offline_flipbook, gates print behind preflight, and blocks public print access', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const author = signIn('Author One', `dp-a-${s}@example.test`, 'author');
    const buyer = signIn('Buyer Reader', `dp-b-${s}@example.test`, 'reader');
    const stranger = signIn('Stranger Reader', `dp-s-${s}@example.test`, 'reader');
    const bookId = `book-${s}`;

    defaultDownloadsPrintStore.registerBook({
      bookId,
      ownerId: author.userId,
      title: 'Astronomy in Ancient India',
      authorName: 'Author One',
      isbn: '978-81-990001-5-4',
      isPaid: true,
      allowDownload: false,
      buyerOrdersByUserId: { [buyer.userId]: 'ORD-777' },
      memberUserIds: [],
      chapters: [{ id: 'ch-1', title: 'Introduction', html: '<p>Aryabhata and Siddhantas.</p>', order: 1 }],
    });

    // Author turns on allowDownload
    const tog = await toggleDownload(
      makeReq(`http://localhost/api/studio/books/${bookId}/download-settings`, {
        method: 'PATCH',
        token: author.token,
        body: { allowDownload: true },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(tog.status).toBe(200);

    // Non-buyer stranger -> 403
    const strangerOpts = await getDownloadOptions(
      makeReq(`http://localhost/api/books/${bookId}/downloads/options`, { token: stranger.token }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(strangerOpts.status).toBe(403);

    // Buyer gets 3 formats (NO offline flip-book) & downloads watermarked PDF
    const buyerOpts = await getDownloadOptions(
      makeReq(`http://localhost/api/books/${bookId}/downloads/options`, { token: buyer.token }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(buyerOpts.status).toBe(200);
    const { options } = await buyerOpts.json();
    expect(options).toHaveLength(3);

    const badFormat = await downloadFormat(
      makeReq(`http://localhost/api/books/${bookId}/downloads/offline_flipbook`, { token: buyer.token }),
      { params: Promise.resolve({ id: bookId, format: 'offline_flipbook' }) }
    );
    expect(badFormat.status).toBe(400);

    const pdfDl = await downloadFormat(
      makeReq(`http://localhost${options[0].downloadUrl}`, { token: buyer.token }),
      { params: Promise.resolve({ id: bookId, format: 'pdf_single' }) }
    );
    expect(pdfDl.status).toBe(200);
    expect(pdfDl.headers.get('x-waims-watermarked')).toBe('true');

    // Reader/public NEVER gets print preflight or print PDF -> 404
    const readerPrint = await runPreflight(
      makeReq(`http://localhost/api/studio/books/${bookId}/print/preflight`, {
        method: 'POST',
        token: buyer.token,
        body: { workFormat: 'book_interior', bleedMm: 3 },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(readerPrint.status).toBe(404);

    // Author preflight failure blocks print generate with 409; passing preflight returns PDF/X-4 FOGRA39
    const badPrint = await generatePrint(
      makeReq(`http://localhost/api/studio/books/${bookId}/print/generate`, {
        method: 'POST',
        token: author.token,
        body: { workFormat: 'book_interior', bleedMm: 0, hasRgbElements: true },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(badPrint.status).toBe(409);

    const okPrint = await generatePrint(
      makeReq(`http://localhost/api/studio/books/${bookId}/print/generate`, {
        method: 'POST',
        token: author.token,
        body: {
          workFormat: 'book_interior',
          standard: 'PDF/X-4',
          iccProfile: 'FOGRA39',
          bleedMm: 3,
          hasRgbElements: false,
        },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(okPrint.status).toBe(200);
    expect((await okPrint.json()).print.iccProfile).toBe('FOGRA39');
  });

  it('R1: allows public published book downloads via slug', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const reader = signIn('Reader Pub', `dp-pub-${s}@example.test`, 'reader');
    const slug = `solar-energy-${s}`;

    defaultDownloadsPrintStore.registerPublishedBook({
      id: `book-pub-${s}`,
      slug,
      ownerId: 'author-pub',
      title: 'Solar Energy Revolution',
      authorName: 'Sunil Verma',
      isPaid: false,
      allowDownload: true,
      chapters: [{ id: 'ch-1', title: 'Solar Tech', html: '<p>PV Cells.</p>' }],
    });

    const optsRes = await getDownloadOptions(
      makeReq(`http://localhost/api/books/${slug}/downloads/options`, { token: reader.token }),
      { params: Promise.resolve({ id: slug }) }
    );
    expect(optsRes.status).toBe(200);
    const { options } = await optsRes.json();
    expect(options).toHaveLength(3);

    const dlRes = await downloadFormat(
      makeReq(`http://localhost${options[0].downloadUrl}`, { token: reader.token }),
      { params: Promise.resolve({ id: slug, format: 'pdf_single' }) }
    );
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers.get('content-type')).toBe('application/pdf');
  });
});
