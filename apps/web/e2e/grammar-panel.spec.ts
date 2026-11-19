import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Grammar Panel in Studio Editor (/studio/books)', () => {
  test('Happy Path: Logged-in author can access studio book editor interface', async ({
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

  test('Not Allowed Path: Unauthenticated visitor attempting to access studio book creator is redirected to login', async ({
    page,
  }) => {
    await page.goto('/studio/books/new', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/login');
  });
});
