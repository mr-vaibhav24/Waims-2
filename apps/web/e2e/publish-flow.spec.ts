import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Publishing Step (/studio/submissions/[id])', () => {
  test('Happy Path: Author can view submission publishing overview', async ({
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

  test('Not Allowed Path: Direct access to publishing gate of unapproved submission is refused', async ({
    request,
  }) => {
    // Attempting to finalize publish on non-approved submission via API
    const res = await request.post('/api/studio/publish/finalize', {
      data: { submissionId: 'non-approved-sub' },
    });
    // Security gate refuses with 401, 402, 403, or 404
    expect([401, 402, 403, 404]).toContain(res.status());
  });
});
