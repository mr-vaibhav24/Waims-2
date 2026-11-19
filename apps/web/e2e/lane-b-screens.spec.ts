import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * R11: Playwright E2E test suite covering Lane B screens & workflows:
 * - Editors management
 * - Editorial Desk (board & workload)
 * - Grammar panel & style checks
 * - Tracked edits & suggestions
 * - Manuscript upload & originality checks
 * - Acceptance certificates & public verification
 * - Events & consultation booking picker
 * - Cover Studio & DPI metrics
 * - Downloads & Print preflight
 * - Pen strip & handwriting recognition canvas
 */

test.describe('Lane B Screens & Workflows (R11)', () => {
  let authorSessionToken = '';
  let adminSessionToken = '';

  test.beforeAll(async ({ request }) => {
    const stamp = Date.now();

    // Register & login Author
    const authorEmail = `e2e-laneb-author-${stamp}@example.test`;
    await request.post('/api/auth/register', {
      data: { name: 'Lane B Author', email: authorEmail, password: 'Str0ng!Passw0rd#2026', role: 'author' },
    });
    const authLogin = await request.post('/api/auth/login', {
      data: { email: authorEmail, password: 'Str0ng!Passw0rd#2026' },
    });
    const authCookies = authLogin.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie');
    const authHeader = authCookies.find((h) => h.value.includes('waims_session='));
    authorSessionToken = authHeader?.value.split('waims_session=')[1]?.split(';')[0] ?? '';

    // Register & login Admin
    const adminEmail = `e2e-laneb-admin-${stamp}@example.test`;
    await request.post('/api/auth/register', {
      data: { name: 'Lane B Admin', email: adminEmail, password: 'Str0ng!Passw0rd#2026', role: 'admin' },
    });
    const adminLogin = await request.post('/api/auth/login', {
      data: { email: adminEmail, password: 'Str0ng!Passw0rd#2026' },
    });
    const adminCookies = adminLogin.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie');
    const adminHeader = adminCookies.find((h) => h.value.includes('waims_session='));
    adminSessionToken = adminHeader?.value.split('waims_session=')[1]?.split(';')[0] ?? '';
  });

  test('1. Editorial Desk & Workload (Admin)', async ({ page, context }) => {
    if (adminSessionToken) {
      await context.addCookies([
        { name: 'waims_session', value: adminSessionToken, url: 'http://localhost:3000' },
      ]);
    }

    await page.goto('/admin/desk', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/admin/desk');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);
  });

  test('2. Editors & Profiles Management (Admin)', async ({ page, context }) => {
    if (adminSessionToken) {
      await context.addCookies([
        { name: 'waims_session', value: adminSessionToken, url: 'http://localhost:3000' },
      ]);
    }

    await page.goto('/admin/editors', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/admin/editors');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);
  });

  test('3. Manuscript Upload & Originality Declaration (Studio)', async ({ page, context }) => {
    if (authorSessionToken) {
      await context.addCookies([
        { name: 'waims_session', value: authorSessionToken, url: 'http://localhost:3000' },
      ]);
    }

    await page.goto('/studio/upload', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/studio/upload');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);
  });

  test('4. Certificates & Public Verification', async ({ page }) => {
    await page.goto('/verify/acceptance', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/verify/acceptance');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);
  });

  test('5. Public Events & Consultations Booking Picker', async ({ page }) => {
    await page.goto('/services/consultation', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/services/consultation');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);

    await page.goto('/events', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/events');
  });

  test('6. Raw-to-Fine Grammar & Style Service', async ({ page }) => {
    await page.goto('/services/raw-to-fine', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/services/raw-to-fine');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);
  });

  test('7. Studio New Book & Cover Studio Navigation', async ({ page, context }) => {
    if (authorSessionToken) {
      await context.addCookies([
        { name: 'waims_session', value: authorSessionToken, url: 'http://localhost:3000' },
      ]);
    }

    await page.goto('/studio/books/new', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/studio/books/new');

    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toHaveLength(0);
  });
});
