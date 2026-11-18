import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';

/* Security regression: the client must never choose a staff role at sign-up. */
const req = (body: unknown) => new NextRequest('http://localhost/api/auth/register', {
  method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 200)}` },
});
const pw = () => `Aa1!${crypto.randomUUID()}`;

describe('POST /api/auth/register role', () => {
  it('ignores a requested super_admin role', async () => {
    const res = await POST(req({ name: 'Test Person', email: `t-${crypto.randomUUID()}@example.test`, password: pw(), role: 'super_admin' }));
    expect(res.status).toBe(201);
    expect((await res.json()).user.role).toBe('reader');
  });
  it('allows author', async () => {
    const res = await POST(req({ name: 'Test Author', email: `a-${crypto.randomUUID()}@example.test`, password: pw(), role: 'author' }));
    expect((await res.json()).user.role).toBe('author');
  });
  it('does not leak internal error text', async () => {
    const email = `d-${crypto.randomUUID()}@example.test`;
    await POST(req({ name: 'Dup Person', email, password: pw() }));
    const res = await POST(req({ name: 'Dup Person', email, password: pw() }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^Registration failed/);
  });
});
