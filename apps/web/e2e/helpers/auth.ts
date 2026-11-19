import type { APIRequestContext, BrowserContext } from '@playwright/test';

export interface TestSessionInfo {
  token: string;
  cookieHeader: string;
  email: string;
  role: string;
}

export async function createAuthorSession(request: APIRequestContext): Promise<TestSessionInfo> {
  const stamp = Date.now();
  const email = `author-e2e-${stamp}@example.test`;
  const password = 'Str0ng!Passw0rd#2026';

  await request.post('/api/auth/register', {
    data: { name: 'E2E Demo Author', email, password, role: 'author' },
  });

  const loginRes = await request.post('/api/auth/login', {
    data: { email, password },
  });

  const cookies = loginRes.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie');
  const sessionCookie = cookies.find((h) => h.value.includes('waims_session='));
  const token = sessionCookie?.value.split('waims_session=')[1]?.split(';')[0] ?? '';

  return {
    token,
    cookieHeader: `waims_session=${token}`,
    email,
    role: 'author',
  };
}

export async function applySessionCookie(context: BrowserContext, token: string, baseUrl = 'http://localhost:3000') {
  if (!token) return;
  await context.addCookies([
    {
      name: 'waims_session',
      value: token,
      url: baseUrl,
    },
  ]);
}
