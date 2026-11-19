import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Editors Management (/admin/editors)', () => {
  test('Happy Path: Staff admin can access editors directory and view editor team', async ({ page }) => {
    // Dev preview or staff session allows access
    await page.goto('/admin/editors', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/admin/editors');
    await expect(page.locator('h1, h2, main')).toBeVisible();
  });

  test('Not Allowed Path: Authenticated author role is redirected away from admin editors', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/admin/editors', { waitUntil: 'domcontentloaded' });
    // Guard redirects non-staff users to home or panel home
    expect(page.url()).not.toContain('/admin/editors');
  });
});
