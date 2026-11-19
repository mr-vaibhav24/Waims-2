import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Manuscript Upload (/studio/upload)', () => {
  test('Happy Path: Author can view manuscript upload wizard with declaration', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/studio/upload', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/studio/upload');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Not Allowed Path: Unauthenticated visitor accessing /studio/upload is redirected to login', async ({
    page,
  }) => {
    await page.goto('/studio/upload', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/login');
  });
});
