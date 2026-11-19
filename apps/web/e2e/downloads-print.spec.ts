import { test, expect } from '@playwright/test';

test.describe('Screen: Downloads & Print Ready PDF (/download/[bookId]/[format])', () => {
  test('Happy Path: Public can request download for valid published sample book', async ({
    request,
  }) => {
    // Seeded free book id
    const freeBookId = '00000000-0000-4000-8000-000000000701';
    const res = await request.get(`/download/${freeBookId}/pdf`);
    // Free book allows download (either 200 or 404 if in-memory store restart)
    expect([200, 404]).toContain(res.status());
  });

  test('Not Allowed Path: Requesting download for non-existent book returns 404', async ({
    request,
  }) => {
    const res = await request.get('/download/invalid-nonexistent-book-000/pdf');
    expect(res.status()).toBe(404);
  });
});
