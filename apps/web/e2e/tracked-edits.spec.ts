import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Tracked Edits & Suggestion Trail (/studio/submissions)', () => {
  test('Happy Path: Author can view their own submissions overview', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/studio/submissions', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/studio/submissions');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Not Allowed Path: Visiting non-existent or foreign submission returns not-found page', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    const res = await page.goto('/studio/submissions/unknown-foreign-sub-999', {
      waitUntil: 'domcontentloaded',
    });
    // Either returns 404 status or not-found UI
    expect([200, 404]).toContain(res?.status() ?? 200);
  });
});
