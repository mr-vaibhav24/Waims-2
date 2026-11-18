import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import {
  AppError,
  can,
  type DocumentEntityType,
  type SnapshotTrigger,
  type UserRole
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { calculateContentStats, extractPlainText } from '../history/prosemirror';
import { createDbClient, type DbClient } from '../index';
import { documentSnapshots, documentStates } from '../schema/history';

export interface PersistentDocumentState {
  documentId: string;
  ownerId: string;
  entityType: DocumentEntityType;
  title: string;
  contentJson: Record<string, unknown> | string;
  contentText: string;
  wordCount: number;
  characterCount: number;
  version: number;
  yjsStateBase64?: string;
  lastEditedBy: { id: string; name: string; role: string };
  lastEditedAt: string;
}

export interface PersistentDocumentSnapshot {
  id: string;
  documentId: string;
  entityType: DocumentEntityType;
  version: number;
  trigger: SnapshotTrigger;
  title: string;
  contentJson: Record<string, unknown> | string;
  contentText: string;
  wordCount: number;
  characterCount: number;
  author: { id: string; name: string; role: string };
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface DocumentHistoryActor {
  id: string;
  name: string;
  role: UserRole;
}

export interface DocumentHistoryPersistenceDriver {
  findDocument(documentId: string): Promise<PersistentDocumentState | null>;
  upsertDocument(state: PersistentDocumentState): Promise<PersistentDocumentState>;
  insertSnapshot(snapshot: PersistentDocumentSnapshot): Promise<PersistentDocumentSnapshot>;
  findSnapshot(snapshotId: string): Promise<PersistentDocumentSnapshot | null>;
  listSnapshots(documentId: string): Promise<PersistentDocumentSnapshot[]>;
}

function parseJsonSafe(raw: string): Record<string, unknown> | string {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return raw;
  }
}

export class DrizzleDocumentHistoryDriver implements DocumentHistoryPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async findDocument(documentId: string): Promise<PersistentDocumentState | null> {
    const rows = await this.db
      .select()
      .from(documentStates)
      .where(eq(documentStates.documentId, documentId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      documentId: row.documentId,
      ownerId: row.ownerId,
      entityType: row.entityType as DocumentEntityType,
      title: row.title,
      contentJson: parseJsonSafe(row.contentJson),
      contentText: row.contentText,
      wordCount: row.wordCount,
      characterCount: row.characterCount,
      version: row.version,
      yjsStateBase64: row.yjsStateBase64 ?? undefined,
      lastEditedBy: {
        id: row.lastEditedById,
        name: row.lastEditedByName,
        role: row.lastEditedByRole
      },
      lastEditedAt: row.lastEditedAt.toISOString()
    };
  }

  public async upsertDocument(state: PersistentDocumentState): Promise<PersistentDocumentState> {
    const serialized =
      typeof state.contentJson === 'string' ? state.contentJson : JSON.stringify(state.contentJson);
    const existing = await this.findDocument(state.documentId);
    if (existing) {
      await this.db
        .update(documentStates)
        .set({
          title: state.title,
          contentJson: serialized,
          contentText: state.contentText,
          wordCount: state.wordCount,
          characterCount: state.characterCount,
          version: state.version,
          yjsStateBase64: state.yjsStateBase64 ?? existing.yjsStateBase64 ?? null,
          lastEditedById: state.lastEditedBy.id,
          lastEditedByName: state.lastEditedBy.name,
          lastEditedByRole: state.lastEditedBy.role,
          lastEditedAt: new Date(state.lastEditedAt)
        })
        .where(eq(documentStates.documentId, state.documentId));
    } else {
      await this.db.insert(documentStates).values({
        documentId: state.documentId,
        ownerId: state.ownerId,
        entityType: state.entityType,
        title: state.title,
        contentJson: serialized,
        contentText: state.contentText,
        wordCount: state.wordCount,
        characterCount: state.characterCount,
        version: state.version,
        yjsStateBase64: state.yjsStateBase64 ?? null,
        lastEditedById: state.lastEditedBy.id,
        lastEditedByName: state.lastEditedBy.name,
        lastEditedByRole: state.lastEditedBy.role,
        lastEditedAt: new Date(state.lastEditedAt)
      });
    }
    return state;
  }

  public async insertSnapshot(snapshot: PersistentDocumentSnapshot): Promise<PersistentDocumentSnapshot> {
    const serialized =
      typeof snapshot.contentJson === 'string'
        ? snapshot.contentJson
        : JSON.stringify(snapshot.contentJson);
    await this.db.insert(documentSnapshots).values({
      id: snapshot.id,
      documentId: snapshot.documentId,
      entityType: snapshot.entityType,
      version: snapshot.version,
      trigger: snapshot.trigger,
      title: snapshot.title,
      contentJson: serialized,
      contentText: snapshot.contentText,
      wordCount: snapshot.wordCount,
      characterCount: snapshot.characterCount,
      authorId: snapshot.author.id,
      authorName: snapshot.author.name,
      authorRole: snapshot.author.role,
      metadataJson: snapshot.metadata ? JSON.stringify(snapshot.metadata) : null,
      createdAt: new Date(snapshot.createdAt)
    });
    return snapshot;
  }

  public async findSnapshot(snapshotId: string): Promise<PersistentDocumentSnapshot | null> {
    const rows = await this.db
      .select()
      .from(documentSnapshots)
      .where(eq(documentSnapshots.id, snapshotId))
      .limit(1);
    const r = rows[0];
    if (!r) return null;
    return this.mapSnapshot(r);
  }

  public async listSnapshots(documentId: string): Promise<PersistentDocumentSnapshot[]> {
    const rows = await this.db
      .select()
      .from(documentSnapshots)
      .where(eq(documentSnapshots.documentId, documentId))
      .orderBy(desc(documentSnapshots.version));
    return rows.map((r) => this.mapSnapshot(r));
  }

  private mapSnapshot(r: typeof documentSnapshots.$inferSelect): PersistentDocumentSnapshot {
    return {
      id: r.id,
      documentId: r.documentId,
      entityType: r.entityType as DocumentEntityType,
      version: r.version,
      trigger: r.trigger as SnapshotTrigger,
      title: r.title,
      contentJson: parseJsonSafe(r.contentJson),
      contentText: r.contentText,
      wordCount: r.wordCount,
      characterCount: r.characterCount,
      author: { id: r.authorId, name: r.authorName, role: r.authorRole },
      metadata: r.metadataJson ? (JSON.parse(r.metadataJson) as Record<string, unknown>) : undefined,
      createdAt: r.createdAt.toISOString()
    };
  }
}

function canAccessDocument(actor: DocumentHistoryActor, ownerId: string): boolean {
  if (actor.id === ownerId) return true;
  if (actor.role === 'admin' || actor.role === 'super_admin') return true;
  return can({ id: actor.id, role: actor.role }, 'publication.edit.any');
}

/**
 * Persistent Document History & Yjs State Repository (Queue v5 Item 3 Domain 3).
 * Enforces OWASP A01 (owner or publication.edit.any staff only; private items return 404).
 */
export class PostgresDocumentHistoryRepository {
  constructor(private readonly driver: DocumentHistoryPersistenceDriver) {}

  public async saveDocumentState(
    actor: DocumentHistoryActor,
    input: {
      documentId: string;
      entityType?: DocumentEntityType;
      title?: string;
      contentJson: Record<string, unknown> | string;
      yjsStateBase64?: string;
    }
  ): Promise<PersistentDocumentState> {
    if (actor.role === 'reader') {
      throw new AppError('Forbidden: readers cannot edit documents', 403, 'FORBIDDEN');
    }

    const existing = await this.driver.findDocument(input.documentId);
    if (existing && !canAccessDocument(actor, existing.ownerId)) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const plain = extractPlainText(input.contentJson);
    const { wordCount, characterCount } = calculateContentStats(plain);
    const nextState: PersistentDocumentState = {
      documentId: input.documentId,
      ownerId: existing?.ownerId ?? actor.id,
      entityType: input.entityType ?? existing?.entityType ?? 'chapter',
      title: input.title ?? existing?.title ?? 'Untitled Chapter',
      contentJson: input.contentJson,
      contentText: plain,
      wordCount,
      characterCount,
      version: existing ? existing.version + 1 : 1,
      yjsStateBase64: input.yjsStateBase64 ?? existing?.yjsStateBase64,
      lastEditedBy: { id: actor.id, name: actor.name, role: actor.role },
      lastEditedAt: new Date().toISOString()
    };

    return this.driver.upsertDocument(nextState);
  }

  public async getDocument(
    actor: DocumentHistoryActor,
    documentId: string
  ): Promise<PersistentDocumentState> {
    const doc = await this.driver.findDocument(documentId);
    if (!doc || !canAccessDocument(actor, doc.ownerId)) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }
    return doc;
  }

  public async createSnapshot(
    actor: DocumentHistoryActor,
    input: {
      documentId: string;
      trigger: SnapshotTrigger;
      title: string;
      metadata?: Record<string, unknown>;
    }
  ): Promise<PersistentDocumentSnapshot> {
    const doc = await this.getDocument(actor, input.documentId);
    const existingSnaps = await this.driver.listSnapshots(input.documentId);
    const nextVersion = existingSnaps.length > 0 ? existingSnaps[0]!.version + 1 : 1;

    const snap: PersistentDocumentSnapshot = {
      id: crypto.randomUUID(),
      documentId: doc.documentId,
      entityType: doc.entityType,
      version: nextVersion,
      trigger: input.trigger,
      title: input.title.trim(),
      contentJson: doc.contentJson,
      contentText: doc.contentText,
      wordCount: doc.wordCount,
      characterCount: doc.characterCount,
      author: { id: actor.id, name: actor.name, role: actor.role },
      metadata: input.metadata,
      createdAt: new Date().toISOString()
    };

    return this.driver.insertSnapshot(snap);
  }

  public async listSnapshots(
    actor: DocumentHistoryActor,
    documentId: string
  ): Promise<PersistentDocumentSnapshot[]> {
    await this.getDocument(actor, documentId);
    return this.driver.listSnapshots(documentId);
  }

  public async restoreSnapshot(
    actor: DocumentHistoryActor,
    documentId: string,
    snapshotId: string
  ): Promise<{ state: PersistentDocumentState; restoreSnapshot: PersistentDocumentSnapshot }> {
    const doc = await this.getDocument(actor, documentId);
    const target = await this.driver.findSnapshot(snapshotId);
    if (!target || target.documentId !== doc.documentId) {
      throw new AppError('Snapshot not found', 404, 'SNAPSHOT_NOT_FOUND');
    }

    const state = await this.saveDocumentState(actor, {
      documentId,
      title: doc.title,
      contentJson: target.contentJson
    });

    const restoreSnapshot = await this.createSnapshot(actor, {
      documentId,
      trigger: 'restore',
      title: `Restored to v${target.version}`,
      metadata: { restoredFromSnapshotId: target.id, restoredFromVersion: target.version }
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'chapter_admin_edit',
      resourceType: 'document',
      resourceId: documentId,
      details: { restoredFromVersion: target.version, snapshotId: target.id }
    });

    return { state, restoreSnapshot };
  }
}

export function createPostgresDocumentHistoryRepository(
  connectionString?: string
): PostgresDocumentHistoryRepository {
  const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new AppError(
      'DATABASE_URL is required for PostgreSQL document history persistence',
      500,
      'MISSING_DATABASE_URL'
    );
  }
  return new PostgresDocumentHistoryRepository(
    new DrizzleDocumentHistoryDriver(createDbClient(url))
  );
}
