import { test, expect } from '@playwright/test';

test.describe('Staff Panel Shell, Sidebar Navigation & Role Visibility (P1-T11)', () => {
  test('renders staff panel sidebar, role groups, active breadcrumbs, and persistent collapse toggle', async ({ page }) => {
    await page.goto('/admin');

    // Dark sidebar navigation shell
    const sidebar = page.locator('aside[aria-label="Panel navigation"]');
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'WAIMS 2.0 panel home' })).toBeVisible();

    // Breadcrumb & View site link
    await expect(page.getByRole('link', { name: 'View site' })).toHaveAttribute('href', '/');

    // In local dev preview (Super Admin), all role groups and primary menu links are visible
    for (const label of [
      'Dashboard',
      'Submissions',
      'Qrate assessments',
      'Similarity checks',
      'Books',
      'Institutions',
      'Orders & refunds',
      'Users & roles',
      'Audit log',
      'Settings'
    ]) {
      await expect(sidebar.getByRole('link', { name: label })).toBeVisible();
    }

    // Active link indicates current page
    await expect(sidebar.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');

    // Navigate to Users & roles and verify active state updates
    await sidebar.getByRole('link', { name: 'Users & roles' }).click();
    await page.waitForURL('**/admin/users');
    await expect(sidebar.getByRole('link', { name: 'Users & roles' })).toHaveAttribute('aria-current', 'page');

    // Collapse sidebar and verify preference persists in localStorage
    const collapseBtn = page.getByRole('button', { name: 'Collapse sidebar' });
    await collapseBtn.click();
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();

    const storedCollapsed = await page.evaluate(() => localStorage.getItem('waims_panel_collapsed'));
    expect(storedCollapsed).toBe('1');

    // Expand back
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
  });

  test('denies panel access to a signed-in non-staff reader and redirects to home', async ({ page }) => {
    const email = `e2e-reader-${Date.now()}@waims.test`;
    const password = 'StrongPassword123!';

    // Register a reader account via real auth API
    const regRes = await page.request.post('/api/auth/register', {
      data: {
        name: 'E2E Reader Account',
        email,
        password,
        role: 'reader'
      }
    });
    expect(regRes.status()).toBeLessThan(300);

    // Log in to receive real HttpOnly waims_session cookie
    const loginRes = await page.request.post('/api/auth/login', {
      data: { email, password }
    });
    expect(loginRes.status()).toBe(200);

    // Attempting to open /admin as a reader must redirect to / with zero staff sidebar rendered
    await page.goto('/admin');
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.locator('aside[aria-label="Panel navigation"]')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Launch your ideas.');
  });
});
