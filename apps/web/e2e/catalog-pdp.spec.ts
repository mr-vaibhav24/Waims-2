import { test, expect } from '@playwright/test';

/*
 * P1-T07-S5 (catalogue) + P1-T09-S6 (book page) end-to-end tests on demo data.
 * The dev seed (POST /api/dev/seed) adds two published DEMO books, so these run on a fresh dev server.
 */
const FREE = { slug: 'demo-open-access-research-guide', title: 'DEMO · Open Access Scholarly Research Guide' };

test.beforeAll(async ({ request }) => {
  const r = await request.post('/api/dev/seed');
  expect(r.status()).toBe(200);
});

test.describe('Catalogue (PLP)', () => {
  test('lists published books as cards linking to their pages', async ({ page }) => {
    const res = await page.goto('/books');
    expect(res?.status()).toBe(200);
    const card = page.locator(`a[href="/books/${FREE.slug}"]`).first();
    await expect(card).toBeVisible();
    await expect(card.locator('h3')).toHaveText(FREE.title);
  });

  test('keeps the search in the address and shows an honest empty state', async ({ page }) => {
    await page.goto('/books?q=zz-no-such-book-zz');
    await expect(page.getByRole('searchbox')).toHaveValue('zz-no-such-book-zz');
    await expect(page.getByText(/no matches/i)).toBeVisible();
  });

  test('ignores unknown query parameters instead of failing', async ({ page }) => {
    const res = await page.goto('/books?evil=%3Cscript%3E&limit=99999');
    expect(res?.status()).toBe(200);
    await expect(page.locator(`a[href="/books/${FREE.slug}"]`).first()).toBeVisible();
  });
});

test.describe('Book page (PDP)', () => {
  test('shows the book with its title and canonical address', async ({ page }) => {
    const res = await page.goto(`/books/${FREE.slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(FREE.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/books/${FREE.slug}$`));
  });

  test('keeps demo books out of search engines (noindex, no Scholar tags, no structured data, no Cite this)', async ({ page }) => {
    await page.goto(`/books/${FREE.slug}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('meta[name="citation_title"]')).toHaveCount(0);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.some((t) => t.includes(FREE.title))).toBe(false);
    await expect(page.getByText(/^cite this$/i)).toHaveCount(0);
  });

  test('returns 404 for a book that does not exist', async ({ page }) => {
    const res = await page.goto('/books/zz-no-such-book-zz');
    expect(res?.status()).toBe(404);
  });
});
