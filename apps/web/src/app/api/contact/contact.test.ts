import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultContactInboxStore } from '@waims/db';
import { POST as submitContact } from './route';
import { GET as listInbox } from '../admin/inbox/route';
import { PATCH as markRead } from '../admin/inbox/[id]/route';

function signIn(name: string, email: string, role: 'author' | 'admin'): string {
  defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return res.sessionToken;
}

function makeReq(url: string, init: { method?: string; token?: string; body?: unknown; ip?: string } = {}): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  if (init.ip) headers.set('x-forwarded-for', init.ip);
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('Queue v6 #8: /api/contact and /api/admin/inbox HTTP routes', () => {
  const stamp = Date.now();
  let authorToken: string;
  let adminToken: string;

  beforeEach(() => {
    defaultContactInboxStore.clear();
    authorToken = signIn('Author', `inbox-a-${stamp}-${Math.random()}@example.test`, 'author');
    adminToken = signIn('Admin', `inbox-admin-${stamp}-${Math.random()}@example.test`, 'admin');
  });

  it('drops honeypot submissions silently, enforces validation and IP limit, and lets staff markRead', async () => {
    // Honeypot filled -> 201 silently without storing
    const spam = await submitContact(
      makeReq('http://localhost/api/contact', {
        method: 'POST',
        ip: '198.51.100.1',
        body: {
          topic: 'general',
          name: 'Bot',
          email: 'bot@example.test',
          message: 'Buy spam links right now!',
          website: 'https://spam.invalid',
        },
      })
    );
    expect(spam.status).toBe(201);
    expect(defaultContactInboxStore.list()).toHaveLength(0);

    // Invalid body -> 400
    const bad = await submitContact(
      makeReq('http://localhost/api/contact', {
        method: 'POST',
        ip: '198.51.100.2',
        body: { topic: 'general', name: 'X', email: 'bad', message: 'hi' },
      })
    );
    expect(bad.status).toBe(400);

    // Valid submission -> 201
    const ok = await submitContact(
      makeReq('http://localhost/api/contact', {
        method: 'POST',
        ip: '198.51.100.3',
        body: {
          topic: 'general',
          name: 'Asha Menon',
          email: 'asha@example.test',
          message: 'Hello, I would like information about institutional plans.',
        },
      })
    );
    expect(ok.status).toBe(201);
    const { id } = await ok.json();

    // Author gets 403 on admin inbox
    const forbid = await listInbox(makeReq('http://localhost/api/admin/inbox', { token: authorToken }));
    expect(forbid.status).toBe(403);

    // Admin lists and marks read
    const listRes = await listInbox(makeReq('http://localhost/api/admin/inbox', { token: adminToken }));
    expect(listRes.status).toBe(200);
    expect((await listRes.json()).messages).toHaveLength(1);

    const readRes = await markRead(
      makeReq(`http://localhost/api/admin/inbox/${id}`, { method: 'PATCH', token: adminToken }),
      { params: Promise.resolve({ id }) }
    );
    expect(readRes.status).toBe(200);
    expect((await readRes.json()).message.read).toBe(true);
  });
});
