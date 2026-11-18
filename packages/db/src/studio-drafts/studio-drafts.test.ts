import { describe, it, expect, beforeEach } from 'vitest';
import { StudioDraftError, StudioDraftStore } from './store';

describe('Queue v6 #6: StudioDraftStore', () => {
  let store: StudioDraftStore;

  beforeEach(() => {
    store = new StudioDraftStore();
  });

  it('creates, updates with optimistic version increment, sanitizes HTML, and lists own drafts', () => {
    const created = store.upsertForOwner('draft-1', 'author-a', {
      title: 'Quantum Monographs',
      chapters: [
        {
          id: 'ch-1',
          title: 'Chapter 1',
          html: '<p>Safe prose</p><script>alert(1)</script><img src=x onerror="evil()" />',
        },
      ],
      font: 'hand2',
      ink: 'blue',
      meta: { language: 'hi' },
    });

    expect(created.version).toBe(1);
    expect(created.chapters[0].html).toContain('<p>Safe prose</p>');
    expect(created.chapters[0].html).not.toContain('<script>');
    expect(created.chapters[0].html).not.toContain('onerror');

    const updated = store.upsertForOwner('draft-1', 'author-a', {
      title: 'Quantum Monographs (Rev 2)',
      chapters: [{ id: 'ch-1', title: 'Chapter 1', html: '<p>Updated</p>' }],
      version: 1,
    });
    expect(updated.version).toBe(2);
    expect(store.listByOwner('author-a')).toHaveLength(1);
  });

  it('rejects stale optimistic version saves with VERSION_CONFLICT (409)', () => {
    store.upsertForOwner('draft-2', 'author-a', {
      title: 'V1',
      chapters: [{ id: 'c1', title: 'C1', html: '<p>one</p>' }],
    });
    store.upsertForOwner('draft-2', 'author-a', {
      title: 'V2',
      chapters: [{ id: 'c1', title: 'C1', html: '<p>two</p>' }],
      version: 1,
    });

    try {
      store.upsertForOwner('draft-2', 'author-a', {
        title: 'Stale write',
        chapters: [{ id: 'c1', title: 'C1', html: '<p>stale</p>' }],
        version: 1,
      });
      expect.unreachable('Expected VERSION_CONFLICT');
    } catch (err) {
      expect(err).toBeInstanceOf(StudioDraftError);
      expect((err as StudioDraftError).code).toBe('VERSION_CONFLICT');
      expect((err as StudioDraftError).status).toBe(409);
      expect((err as StudioDraftError).currentVersion).toBe(2);
    }
  });

  it('enforces owner-only 404 isolation and soft-delete', () => {
    store.upsertForOwner('private-draft', 'author-a', {
      title: 'Secret',
      chapters: [{ id: 'c1', title: 'C1', html: '<p>Mine</p>' }],
    });

    // Author B gets null / 404 on get, put, delete, list
    expect(store.getForOwner('private-draft', 'author-b')).toBeNull();
    expect(store.listByOwner('author-b')).toHaveLength(0);
    expect(store.softDeleteForOwner('private-draft', 'author-b')).toBe(false);
    expect(() =>
      store.upsertForOwner('private-draft', 'author-b', {
        title: 'Hijack',
        chapters: [{ id: 'c1', title: 'C1', html: '<p>nope</p>' }],
      })
    ).toThrow(StudioDraftError);

    // Author A soft-deletes -> hidden from list & get
    expect(store.softDeleteForOwner('private-draft', 'author-a')).toBe(true);
    expect(store.getForOwner('private-draft', 'author-a')).toBeNull();
    expect(store.listByOwner('author-a')).toHaveLength(0);
  });

  it('enforces 200-chapter and 2 MB size limits', () => {
    const tooMany = Array.from({ length: 201 }, (_, i) => ({
      id: `ch-${i}`,
      title: `Chapter ${i}`,
      html: '<p>ok</p>',
    }));
    expect(() =>
      store.upsertForOwner('big-ch', 'author-a', { title: 'Big', chapters: tooMany })
    ).toThrow(StudioDraftError);

    const hugeHtml = '<p>' + 'a'.repeat(2 * 1024 * 1024 + 512) + '</p>';
    try {
      store.upsertForOwner('big-bytes', 'author-a', {
        title: 'Huge',
        chapters: [{ id: 'c1', title: 'C1', html: hugeHtml }],
      });
      expect.unreachable('Expected TOO_LARGE');
    } catch (err) {
      expect((err as StudioDraftError).code).toBe('TOO_LARGE');
      expect((err as StudioDraftError).status).toBe(413);
    }
  });
});
