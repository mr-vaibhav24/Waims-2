import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuditStore,
  defaultAuthEngine,
  defaultAuthorEarningsStore,
  defaultSiteSettingsStore,
} from '@waims/db';
import { GET as getEarnings } from './route';
import { GET as getPublicSettings } from '../../site-settings/route';
import { GET as getAdminSettings, PUT as putAdminSettings } from '../../admin/site-settings/route';

function signIn(
  name: string,
  email: string,
  role: 'reader' | 'author' | 'admin' | 'super_admin'
): { id: string; token: string } {
  const { user } = defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return { id: user.id, token: res.sessionToken };
}

function makeReq(url: string, init: { method?: string; token?: string; body?: unknown } = {}): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('Queue v6 #13: /api/studio/earnings & /api/admin/site-settings HTTP routes', () => {
  const stamp = Date.now();

  beforeEach(() => {
    defaultAuthorEarningsStore.clear();
    defaultSiteSettingsStore.reset();
  });

  it('scopes GET /api/studio/earnings strictly to the signed-in author and blocks readers/unauth', async () => {
    const reader = signIn('Reader', `earn-r-${stamp}-${Math.random()}@example.test`, 'reader');
    const authorA = signIn('Author A', `earn-a-${stamp}-${Math.random()}@example.test`, 'author');
    const authorB = signIn('Author B', `earn-b-${stamp}-${Math.random()}@example.test`, 'author');

    defaultAuthorEarningsStore.recordSale({
      authorId: authorA.id,
      bookId: 'b1',
      bookTitle: 'Book A',
      orderId: 'o1',
      grossAmountInr: 1200,
    });
    defaultAuthorEarningsStore.recordSale({
      authorId: authorB.id,
      bookId: 'b2',
      bookTitle: 'Book B',
      orderId: 'o2',
      grossAmountInr: 3000,
    });

    expect((await getEarnings(makeReq('http://localhost/api/studio/earnings'))).status).toBe(401);
    expect(
      (await getEarnings(makeReq('http://localhost/api/studio/earnings', { token: reader.token }))).status
    ).toBe(403);

    const aRes = await getEarnings(
      makeReq(`http://localhost/api/studio/earnings?authorId=${authorB.id}`, { token: authorA.token })
    );
    expect(aRes.status).toBe(200);
    const { earnings } = await aRes.json();
    expect(earnings.authorId).toBe(authorA.id);
    expect(earnings.grossSalesInr).toBe(1200);
    expect(earnings.sales).toHaveLength(1);
  });

  it('enforces admin.settings.manage on site settings, rejects javascript: URLs, and audits updates', async () => {
    const author = signIn('Author', `set-a-${stamp}-${Math.random()}@example.test`, 'author');
    const superAdmin = signIn('Owner', `set-sa-${stamp}-${Math.random()}@example.test`, 'super_admin');

    expect(
      (await getAdminSettings(makeReq('http://localhost/api/admin/site-settings', { token: author.token }))).status
    ).toBe(403);

    const badUrl = await putAdminSettings(
      makeReq('http://localhost/api/admin/site-settings', {
        method: 'PUT',
        token: superAdmin.token,
        body: { announcementBar: { enabled: true, text: 'Click', href: 'javascript:alert(1)' } },
      })
    );
    expect(badUrl.status).toBe(400);

    const ok = await putAdminSettings(
      makeReq('http://localhost/api/admin/site-settings', {
        method: 'PUT',
        token: superAdmin.token,
        body: {
          announcementBar: {
            enabled: true,
            text: 'Call for papers open now',
            href: '/books',
          },
        },
      })
    );
    expect(ok.status).toBe(200);
    expect(defaultAuditStore.query({ action: 'site_settings_updated' }).length).toBeGreaterThan(0);

    const pub = await getPublicSettings(makeReq('http://localhost/api/site-settings'));
    expect(pub.status).toBe(200);
    const pubData = await pub.json();
    expect(pubData.announcementBar.enabled).toBe(true);
    expect(pubData.announcementBar.text).toBe('Call for papers open now');
  });
});
