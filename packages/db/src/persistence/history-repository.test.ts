import { describe, it, expect } from 'vitest';
import {
  PostgresDocumentHistoryRepository,
  type DocumentHistoryPersistenceDriver,
  type PersistentDocumentSnapshot,
  type PersistentDocumentState
} from './history-repository';

class SimulatedHistoryDriver implements DocumentHistoryPersistenceDriver {
  public docs = new Map<string, PersistentDocumentState>();
  public snaps = new Map<string, PersistentDocumentSnapshot>();

  public async findDocument(documentId: string) {
    const d = this.docs.get(documentId);
    return d ? { ...d } : null;
  }
  public async upsertDocument(state: PersistentDocumentState) {
    this.docs.set(state.documentId, { ...state });
    return { ...state };
  }
  public async insertSnapshot(snapshot: PersistentDocumentSnapshot) {
    this.snaps.set(snapshot.id, { ...snapshot });
    return { ...snapshot };
  }
  public async findSnapshot(snapshotId: string) {
    const s = this.snaps.get(snapshotId);
    return s ? { ...s } : null;
  }
  public async listSnapshots(documentId: string) {
    return Array.from(this.snaps.values())
      .filter((s) => s.documentId === documentId)
      .sort((a, b) => b.version - a.version);
  }
}

describe('PostgresDocumentHistoryRepository (Queue v5 Item 3 — Document History Persistence)', () => {
  it('persists live ProseMirror + Yjs state, snapshots, and restores across restarts with 404 A01 isolation', async () => {
    const db = new SimulatedHistoryDriver();
    const repo = new PostgresDocumentHistoryRepository(db);

    const authorA = { id: 'author-a', name: 'Author A', role: 'author' as const };
    const authorB = { id: 'author-b', name: 'Author B', role: 'author' as const };
    const admin = { id: 'admin-1', name: 'Admin', role: 'admin' as const };

    await repo.saveDocumentState(authorA, {
      documentId: 'chapter-101',
      title: 'Chapter 1: Foundations',
      contentJson: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First draft paragraph.' }] }] },
      yjsStateBase64: 'AQIDBA=='
    });

    const v1 = await repo.createSnapshot(authorA, {
      documentId: 'chapter-101',
      trigger: 'manual',
      title: 'Checkpoint v1'
    });
    expect(v1.version).toBe(1);

    // Author B gets 404 (private document non-enumeration)
    await expect(repo.getDocument(authorB, 'chapter-101')).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      repo.saveDocumentState(authorB, {
        documentId: 'chapter-101',
        contentJson: { type: 'doc', content: [] }
      })
    ).rejects.toMatchObject({ statusCode: 404 });

    // Author A updates content, then simulates restart
    await repo.saveDocumentState(authorA, {
      documentId: 'chapter-101',
      contentJson: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Second revised paragraph.' }] }] },
      yjsStateBase64: 'BQYHCA=='
    });

    const restarted = new PostgresDocumentHistoryRepository(db);
    const live = await restarted.getDocument(authorA, 'chapter-101');
    expect(live.yjsStateBase64).toBe('BQYHCA==');
    expect(live.contentText).toContain('Second revised paragraph.');

    // Admin can restore v1 safely -> creates v2 restore snapshot
    const restored = await restarted.restoreSnapshot(admin, 'chapter-101', v1.id);
    expect(restored.state.contentText).toContain('First draft paragraph.');
    expect(restored.restoreSnapshot.trigger).toBe('restore');
    expect(restored.restoreSnapshot.version).toBe(2);
  });
});
