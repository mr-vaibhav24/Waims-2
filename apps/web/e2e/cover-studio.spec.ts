import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Cover Studio (/studio/books/[id]/cover)', () => {
  test('Happy Path: Authenticated author can access their studio books list to open Cover Studio', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/studio/books', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/studio/books');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Not Allowed Path: Unauthenticated visitor accessing book cover route is redirected to login', async ({
    page,
  }) => {
    await page.goto('/studio/books/00000000-0000-4000-8000-000000000101/cover', {
      waitUntil: 'domcontentloaded',
    });
    expect(page.url()).toContain('/login');
  });
});
