import { describe, it, expect, beforeEach } from 'vitest';
import { AuthorProjectStore, ProjectError } from './store';

describe('AuthorProjectStore', () => {
  let store: AuthorProjectStore;
  const author1 = 'author-user-111';
  const author2 = 'author-user-222';

  beforeEach(() => {
    store = new AuthorProjectStore();
  });

  it('creates and lists projects for an author', () => {
    store.createProject(author1, {
      title: 'First Epic Novel',
      description: 'A sci-fi journey',
      language: 'en',
      targetWordCount: 50000,
    });

    store.createProject(author1, {
      title: 'Second Hindi Story',
      description: 'एक रोमांचक यात्रा',
      language: 'hi',
      targetWordCount: 25000,
    });

    const list = store.listProjectsForOwner(author1);
    expect(list).toHaveLength(2);
    expect(list.map((p) => p.title)).toContain('First Epic Novel');
    expect(list.map((p) => p.title)).toContain('Second Hindi Story');
  });

  it('enforces OWASP A01 access control (owner isolation)', () => {
    const p1 = store.createProject(author1, {
      title: 'Author 1 Private Work',
    });

    // Author 2 cannot see author 1 project in list
    const author2List = store.listProjectsForOwner(author2);
    expect(author2List).toHaveLength(0);

    // Author 2 cannot fetch author 1 project
    const fetched = store.getProjectForOwner(p1.id, author2);
    expect(fetched).toBeNull();

    // Author 2 cannot update author 1 project
    expect(() =>
      store.updateProjectForOwner(p1.id, author2, { title: 'Hacked Title' })
    ).toThrowError(ProjectError);

    // Author 2 cannot delete author 1 project
    expect(() =>
      store.deleteProjectForOwner(p1.id, author2)
    ).toThrowError(ProjectError);
  });

  it('updates project fields and updates timestamp', () => {
    const project = store.createProject(author1, {
      title: 'Draft Title',
      language: 'en',
    });

    const updated = store.updateProjectForOwner(project.id, author1, {
      title: 'Refined Title',
      status: 'in_progress',
      targetWordCount: 60000,
    });

    expect(updated.title).toBe('Refined Title');
    expect(updated.status).toBe('in_progress');
    expect(updated.targetWordCount).toBe(60000);
    expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(project.createdAt).getTime()
    );
  });

  it('updates project stats (wordCount and chapterCount)', () => {
    const project = store.createProject(author1, {
      title: 'Work in Progress',
    });

    const withStats = store.updateProjectStats(project.id, author1, {
      wordCount: 1250,
      chapterCount: 3,
    });

    expect(withStats.currentWordCount).toBe(1250);
    expect(withStats.chapterCount).toBe(3);
  });

  it('soft-deletes project so it disappears from lists and reads', () => {
    const project = store.createProject(author1, {
      title: 'To Be Deleted',
    });

    const deleted = store.deleteProjectForOwner(project.id, author1);
    expect(deleted).toBe(true);

    // No longer in list
    const list = store.listProjectsForOwner(author1);
    expect(list).toHaveLength(0);

    // Cannot fetch
    const fetched = store.getProjectForOwner(project.id, author1);
    expect(fetched).toBeNull();
  });
});
