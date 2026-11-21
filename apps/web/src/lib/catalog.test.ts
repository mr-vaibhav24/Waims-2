import { describe, expect, it } from 'vitest';
import { catalogQuery } from './catalog';

/* P1-T07-S5: the catalogue only forwards whitelisted filters to the API, with a fixed page size. */
describe('catalogQuery', () => {
  it('keeps only the allowed filters and always sets limit=12', () => {
    const q = catalogQuery({ type: 'book', language: 'hi', sort: 'newest', q: 'yoga', page: '2', evil: 'x', limit: '9999', authorId: 'abc' });
    expect(Object.fromEntries(q)).toEqual({ type: 'book', language: 'hi', sort: 'newest', q: 'yoga', page: '2', limit: '12' });
  });

  it('uses the first value when a filter is repeated', () => {
    expect(catalogQuery({ type: ['article', 'book'] }).get('type')).toBe('article');
  });

  it('drops empty and over-long values', () => {
    const q = catalogQuery({ q: '', stream: 'x'.repeat(201), status: 'published' });
    expect(q.has('q')).toBe(false);
    expect(q.has('stream')).toBe(false);
    expect(q.get('status')).toBe('published');
  });
});
