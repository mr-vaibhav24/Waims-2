import { eq, desc } from 'drizzle-orm';
import type { ManuscriptUploadRecord } from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import { uploadedManuscripts } from '../schema/lane-b-stores';

export interface ManuscriptUploadPersistenceDriver {
  saveManuscript(record: ManuscriptUploadRecord): Promise<ManuscriptUploadRecord>;
  getManuscript(id: string): Promise<ManuscriptUploadRecord | null>;
  listManuscriptsByOwner(ownerId: string): Promise<ManuscriptUploadRecord[]>;
  deleteManuscript(id: string): Promise<boolean>;
}

export class DrizzleManuscriptUploadDriver implements ManuscriptUploadPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveManuscript(record: ManuscriptUploadRecord): Promise<ManuscriptUploadRecord> {
    await this.db
      .insert(uploadedManuscripts)
      .values({
        id: record.id,
        ownerId: record.ownerId,
        bookId: record.bookId ?? undefined,
        title: record.title,
        originalFilename: record.originalFilename,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        language: record.language,
        status: record.status,
        ocrApplied: record.ocrApplied,
        chapters: record.chapters,
        detectedIsbns: record.detectedIsbns as any,
        hasAlreadyPublishedFlag: record.hasAlreadyPublishedFlag,
        declaration: record.declaration ?? undefined,
        similarityCheck: record.similarityCheck,
        createdAt: new Date(record.createdAt),
        updatedAt: new Date(record.updatedAt),
      })
      .onConflictDoUpdate({
        target: uploadedManuscripts.id,
        set: {
          title: record.title,
          status: record.status,
          ocrApplied: record.ocrApplied,
          chapters: record.chapters,
          detectedIsbns: record.detectedIsbns as any,
          hasAlreadyPublishedFlag: record.hasAlreadyPublishedFlag,
          declaration: record.declaration ?? undefined,
          similarityCheck: record.similarityCheck,
          updatedAt: new Date(record.updatedAt),
        },
      });

    return record;
  }

  public async getManuscript(id: string): Promise<ManuscriptUploadRecord | null> {
    const rows = await this.db
      .select()
      .from(uploadedManuscripts)
      .where(eq(uploadedManuscripts.id, id))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]!);
  }

  public async listManuscriptsByOwner(ownerId: string): Promise<ManuscriptUploadRecord[]> {
    const rows = await this.db
      .select()
      .from(uploadedManuscripts)
      .where(eq(uploadedManuscripts.ownerId, ownerId))
      .orderBy(desc(uploadedManuscripts.updatedAt));

    return rows.map((r) => this.mapRow(r));
  }

  public async deleteManuscript(id: string): Promise<boolean> {
    await this.db.delete(uploadedManuscripts).where(eq(uploadedManuscripts.id, id));
    return true;
  }

  private mapRow(row: any): ManuscriptUploadRecord {
    return {
      id: row.id,
      ownerId: row.ownerId,
      bookId: row.bookId,
      title: row.title,
      originalFilename: row.originalFilename,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      language: row.language,
      status: row.status,
      ocrApplied: row.ocrApplied,
      chapters: row.chapters,
      detectedIsbns: row.detectedIsbns,
      hasAlreadyPublishedFlag: row.hasAlreadyPublishedFlag,
      declaration: row.declaration,
      similarityCheck: row.similarityCheck,
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  }
}

export class InMemoryManuscriptUploadDriver implements ManuscriptUploadPersistenceDriver {
  private readonly store = new Map<string, ManuscriptUploadRecord>();

  public async saveManuscript(record: ManuscriptUploadRecord): Promise<ManuscriptUploadRecord> {
    this.store.set(record.id, JSON.parse(JSON.stringify(record)));
    return record;
  }

  public async getManuscript(id: string): Promise<ManuscriptUploadRecord | null> {
    const m = this.store.get(id);
    return m ? JSON.parse(JSON.stringify(m)) : null;
  }

  public async listManuscriptsByOwner(ownerId: string): Promise<ManuscriptUploadRecord[]> {
    return Array.from(this.store.values())
      .filter((m) => m.ownerId === ownerId)
      .map((m) => JSON.parse(JSON.stringify(m)));
  }

  public async deleteManuscript(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}

export class ManuscriptUploadPgRepository {
  private readonly driver: ManuscriptUploadPersistenceDriver;

  constructor(driver?: ManuscriptUploadPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleManuscriptUploadDriver(db);
    } else {
      this.driver = new InMemoryManuscriptUploadDriver();
    }
  }

  public async save(record: ManuscriptUploadRecord) {
    return this.driver.saveManuscript(record);
  }
  public async get(id: string) {
    return this.driver.getManuscript(id);
  }
  public async listByOwner(ownerId: string) {
    return this.driver.listManuscriptsByOwner(ownerId);
  }
  public async delete(id: string) {
    return this.driver.deleteManuscript(id);
  }
}
