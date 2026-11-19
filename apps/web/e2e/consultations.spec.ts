import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Consultation Booking (/services/consultation & /admin/consultations)', () => {
  test('Happy Path: Public visitor can view consultation service overview', async ({ page }) => {
    await page.goto('/services/consultation', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/services/consultation');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Not Allowed Path: Author attempting to access staff consultations queue is redirected', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/admin/consultations', { waitUntil: 'domcontentloaded' });
    expect(page.url()).not.toContain('/admin/consultations');
  });
});
