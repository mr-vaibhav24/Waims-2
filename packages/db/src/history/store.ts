import { can, type UserRole } from '@waims/types';
import crypto from 'node:crypto';
import {
  type DocumentSnapshot,
  type DocumentEntityType,
  type SnapshotTrigger,
  type DocumentDiffResponse,
} from '@waims/types';
import { extractPlainText, calculateContentStats, createDefaultDocument } from './prosemirror';
import { computeWordDiff } from './diff';
import { logAuditEvent } from '../audit';

export interface DocumentLiveState {
  documentId: string;
  /** User who created the document; only they (or staff who may edit any book) can open its history. */
  ownerId: string;
  entityType: DocumentEntityType;
  title: string;
  contentJson: Record<string, unknown> | string;
  contentText: string;
  wordCount: number;
  characterCount: number;
  version: number;
  lastEditedAt: string;
  lastEditedBy: {
    id: string;
    name: string;
    role: string;
  };
  yjsStateBase64?: string;
}

export class DocumentHistoryStore {
  // In-memory document states and snapshot history (backed by Postgres in production)
  private documents = new Map<string, DocumentLiveState>();
  private snapshots = new Map<string, DocumentSnapshot>();
  private documentSnapshots = new Map<string, string[]>(); // documentId -> snapshotIds[]

  public getDocumentIfExists(documentId: string): DocumentLiveState | undefined {
    return this.documents.get(documentId);
  }

  /**
   * Retrieves or initializes live state for a document.
   */
  public getOrCreateDocument(
    documentId: string,
    entityType: DocumentEntityType = 'chapter',
    initialTitle = 'Untitled Chapter',
    initialBody = '',
    user = { id: 'system', name: 'System', role: 'author' }
  ): DocumentLiveState {
    const existing = this.documents.get(documentId);
    if (existing) {
      return existing;
    }

    const defaultJson = createDefaultDocument(initialTitle, initialBody);
    const plainText = extractPlainText(defaultJson);
    const { wordCount, characterCount } = calculateContentStats(plainText);

    const newState: DocumentLiveState = {
      documentId,
      ownerId: user.id,
      entityType,
      title: initialTitle,
      contentJson: defaultJson,
      contentText: plainText,
      wordCount,
      characterCount,
      version: 1,
      lastEditedAt: new Date().toISOString(),
      lastEditedBy: user,
    };

    this.documents.set(documentId, newState);

    // Create baseline initial snapshot (v1)
    this.createSnapshot({
      documentId,
      entityType,
      trigger: 'manual',
      title: 'Initial Document Creation',
      contentJson: defaultJson,
      contentText: plainText,
      user,
    });

    return newState;
  }

  /**
   * Updates current live document state (debounced autosave target).
   */
  public saveDocumentState(
    documentId: string,
    contentJson: Record<string, unknown> | string,
    user: { id: string; name: string; role: string },
    title?: string,
    yjsStateBase64?: string
  ): DocumentLiveState {
    const doc = this.documents.get(documentId);
    const plainText = extractPlainText(contentJson);
    const { wordCount, characterCount } = calculateContentStats(plainText);

    if (doc) {
      doc.contentJson = contentJson;
      doc.contentText = plainText;
      doc.wordCount = wordCount;
      doc.characterCount = characterCount;
      doc.lastEditedAt = new Date().toISOString();
      doc.lastEditedBy = user;
      if (title) doc.title = title;
      if (yjsStateBase64) doc.yjsStateBase64 = yjsStateBase64;
      return doc;
    }

    const newState: DocumentLiveState = {
      documentId,
      ownerId: user.id,
      entityType: 'chapter',
      title: title || 'Untitled Chapter',
      contentJson,
      contentText: plainText,
      wordCount,
      characterCount,
      version: 1,
      lastEditedAt: new Date().toISOString(),
      lastEditedBy: user,
      yjsStateBase64,
    };
    this.documents.set(documentId, newState);
    return newState;
  }

  /**
   * Creates a persistent immutable snapshot of document content.
   */
  public async createSnapshot(params: {
    documentId: string;
    entityType?: DocumentEntityType;
    trigger: SnapshotTrigger;
    title?: string;
    contentJson: Record<string, unknown> | string;
    contentText?: string;
    user: { id: string; name: string; role: string };
    metadata?: Record<string, unknown>;
  }): Promise<DocumentSnapshot> {
    const { documentId, trigger, user, metadata } = params;
    const entityType = params.entityType || 'chapter';
    const plainText = params.contentText || extractPlainText(params.contentJson);
    const { wordCount, characterCount } = calculateContentStats(plainText);

    const existingIds = this.documentSnapshots.get(documentId) || [];
    const nextVersion = existingIds.length + 1;

    // Generate descriptive default title if none provided
    let title = params.title;
    if (!title) {
      if (trigger === 'timer') title = `Autosave v${nextVersion}`;
      else if (trigger === 'manual') title = `Manual save v${nextVersion}`;
      else if (trigger === 'ai_accept') title = `AI suggestions accepted (v${nextVersion})`;
      else if (trigger === 'admin_edit') title = `Admin edit by ${user.name} (v${nextVersion})`;
      else if (trigger === 'restore') title = `Restored version v${nextVersion}`;
    }

    const snapshot: DocumentSnapshot = {
      id: crypto.randomUUID(),
      documentId,
      entityType,
      version: nextVersion,
      trigger,
      title,
      contentJson: params.contentJson,
      contentText: plainText,
      wordCount,
      characterCount,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
      metadata,
      createdAt: new Date().toISOString(),
    };

    this.snapshots.set(snapshot.id, snapshot);
    existingIds.push(snapshot.id);
    this.documentSnapshots.set(documentId, existingIds);

    // Update live state version
    const live = this.documents.get(documentId);
    if (live) {
      live.version = nextVersion;
    }

    // Audit logging for administrative edits (institution/WAIMS)
    if (trigger === 'admin_edit') {
      await logAuditEvent({
        userId: user.id,
        action: 'chapter_admin_edit',
        resourceType: 'document',
        resourceId: documentId,
        details: {
          snapshotId: snapshot.id,
          version: nextVersion,
          rationale: metadata?.rationale || 'Administrative editorial adjustment',
          wordCountDelta: metadata?.wordCountDelta,
        },
      });
    }

    // Prune excess timer snapshots (retention: keep last 50 timer snapshots per document)
    this.pruneTimerSnapshots(documentId);

    return snapshot;
  }

  /**
   * Lists all historical snapshots for a document in reverse chronological order.
   */
  /**
   * QC (P2-T04, A01): may this user read or change this document's history?
   * Owner, or a role allowed to edit any publication / review any submission. Unknown documents: false.
   */
  public canAccess(documentId: string, user: { id: string; role: string }): boolean {
    const doc = this.documents.get(documentId);
    if (!doc) return false;
    if (doc.ownerId === user.id) return true;
    const ctx = { id: user.id, role: user.role as UserRole };
    return can(ctx, 'publication.edit.any') || can(ctx, 'submission.review.any');
  }

  /** True if the document exists in the store (used to decide create vs. access check). */
  public hasDocument(documentId: string): boolean {
    return this.documents.has(documentId);
  }

  public listSnapshots(documentId: string): DocumentSnapshot[] {
    const ids = this.documentSnapshots.get(documentId) || [];
    return ids
      .map((id) => this.snapshots.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.version - a.version);
  }

  /**
   * Retrieves a single snapshot by its ID.
   */
  public getSnapshot(snapshotId: string): DocumentSnapshot | undefined {
    return this.snapshots.get(snapshotId);
  }

  /**
   * Computes a structured word-level diff between two snapshots.
   */
  public compareSnapshots(
    documentId: string,
    fromSnapshotId: string,
    toSnapshotId: string
  ): DocumentDiffResponse {
    const fromSnap = this.snapshots.get(fromSnapshotId);
    const toSnap = this.snapshots.get(toSnapshotId);

    if (!fromSnap) {
      throw new Error(`Snapshot '${fromSnapshotId}' not found`);
    }
    if (!toSnap) {
      throw new Error(`Snapshot '${toSnapshotId}' not found`);
    }

    const { chunks, additionsCount, deletionsCount } = computeWordDiff(
      fromSnap.contentText,
      toSnap.contentText
    );

    return {
      documentId,
      fromSnapshotId,
      toSnapshotId,
      fromVersion: fromSnap.version,
      toVersion: toSnap.version,
      additionsCount,
      deletionsCount,
      chunks,
    };
  }

  /**
   * Restores a document to a prior snapshot state.
   * Guarantees zero data loss: automatically takes a backup snapshot of current state before restoring.
   */
  public async restoreSnapshot(
    documentId: string,
    targetSnapshotId: string,
    user: { id: string; name: string; role: string },
    reason?: string
  ): Promise<{
    restoredDocument: DocumentLiveState;
    backupSnapshot: DocumentSnapshot;
    restoredFrom: DocumentSnapshot;
  }> {
    const target = this.snapshots.get(targetSnapshotId);
    if (!target) {
      throw new Error(`Target snapshot '${targetSnapshotId}' not found`);
    }

    const currentDoc = this.getOrCreateDocument(documentId, target.entityType, target.title);

    // 1. Take a safety backup snapshot of current live state before overwriting
    const backupSnapshot = await this.createSnapshot({
      documentId,
      entityType: currentDoc.entityType,
      trigger: 'restore',
      title: `Pre-restore backup (before restoring to v${target.version})`,
      contentJson: currentDoc.contentJson,
      contentText: currentDoc.contentText,
      user,
      metadata: {
        restoringToVersion: target.version,
        restoringToSnapshotId: target.id,
        reason: reason || 'Rollback to earlier version',
      },
    });

    // 2. Overwrite current document state with target snapshot's contents
    currentDoc.contentJson = target.contentJson;
    currentDoc.contentText = target.contentText;
    currentDoc.wordCount = target.wordCount;
    currentDoc.characterCount = target.characterCount;
    currentDoc.lastEditedAt = new Date().toISOString();
    currentDoc.lastEditedBy = user;

    // 3. Create post-restore snapshot documenting active restored state
    await this.createSnapshot({
      documentId,
      entityType: currentDoc.entityType,
      trigger: 'restore',
      title: `Restored to v${target.version}`,
      contentJson: target.contentJson,
      contentText: target.contentText,
      user,
      metadata: {
        restoredFromVersion: target.version,
        restoredFromSnapshotId: target.id,
        reason,
      },
    });

    // 4. Log audit event
    await logAuditEvent({
      userId: user.id,
      action: 'editorial_decision',
      resourceType: 'document',
      resourceId: documentId,
      details: {
        action: 'document_restore',
        restoredToVersion: target.version,
        targetSnapshotId: target.id,
        backupSnapshotId: backupSnapshot.id,
        reason,
      },
    });

    return {
      restoredDocument: currentDoc,
      backupSnapshot,
      restoredFrom: target,
    };
  }

  /**
   * Prunes excessive timer snapshots to conserve storage while keeping manual/AI/admin snapshots forever.
   */
  private pruneTimerSnapshots(documentId: string, maxTimerSnapshots = 50): void {
    const ids = this.documentSnapshots.get(documentId) || [];
    const timerSnapshots = ids
      .map((id) => this.snapshots.get(id)!)
      .filter((s) => s && s.trigger === 'timer')
      .sort((a, b) => a.version - b.version);

    if (timerSnapshots.length > maxTimerSnapshots) {
      const toRemove = timerSnapshots.slice(0, timerSnapshots.length - maxTimerSnapshots);
      for (const snap of toRemove) {
        this.snapshots.delete(snap.id);
        const index = ids.indexOf(snap.id);
        if (index !== -1) ids.splice(index, 1);
      }
    }
  }

  public clear(): void {
    this.documents.clear();
    this.snapshots.clear();
    this.documentSnapshots.clear();
  }
}

const g_history = globalThis as unknown as { __waimsDocumentHistoryStore?: DocumentHistoryStore };
export const defaultDocumentHistoryStore: DocumentHistoryStore = (g_history.__waimsDocumentHistoryStore ??= new DocumentHistoryStore());
