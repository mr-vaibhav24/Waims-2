import { eq, desc } from 'drizzle-orm';
import type { CoverDesignRecord, CoverAssetRecord } from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import { coverDesigns, coverAssets } from '../schema/lane-b-stores';

export interface CoverStudioPersistenceDriver {
  saveDesign(design: CoverDesignRecord): Promise<CoverDesignRecord>;
  getDesign(bookId: string): Promise<CoverDesignRecord | null>;
  saveAsset(asset: CoverAssetRecord): Promise<CoverAssetRecord>;
  getAsset(id: string): Promise<CoverAssetRecord | null>;
  listAssetsByBook(bookId: string): Promise<CoverAssetRecord[]>;
}

export class DrizzleCoverStudioDriver implements CoverStudioPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveDesign(d: CoverDesignRecord): Promise<CoverDesignRecord> {
    await this.db
      .insert(coverDesigns)
      .values({
        id: d.id,
        bookId: d.bookId,
        ownerId: d.ownerId,
        name: d.name,
        isActive: d.isActive,
        templateId: d.templateId,
        pageCount: d.pageCount,
        paperStock: d.paperStock,
        bindingType: d.bindingType,
        geometry: d.geometry,
        focalPoint: d.focalPoint,
        layers: d.layers,
        dpiReport: d.dpiReport,
        createdAt: new Date(d.createdAt),
        updatedAt: new Date(d.updatedAt),
      })
      .onConflictDoUpdate({
        target: coverDesigns.id,
        set: {
          name: d.name,
          isActive: d.isActive,
          templateId: d.templateId,
          pageCount: d.pageCount,
          paperStock: d.paperStock,
          bindingType: d.bindingType,
          geometry: d.geometry,
          focalPoint: d.focalPoint,
          layers: d.layers,
          dpiReport: d.dpiReport,
          updatedAt: new Date(d.updatedAt),
        },
      });

    return d;
  }

  public async getDesign(bookId: string): Promise<CoverDesignRecord | null> {
    const rows = await this.db
      .select()
      .from(coverDesigns)
      .where(eq(coverDesigns.bookId, bookId))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapDesign(rows[0]!);
  }

  public async saveAsset(a: CoverAssetRecord): Promise<CoverAssetRecord> {
    await this.db
      .insert(coverAssets)
      .values({
        id: a.id,
        bookId: a.bookId,
        ownerId: a.ownerId,
        filename: a.filename,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
        widthPx: a.widthPx,
        heightPx: a.heightPx,
        originalWidthPx: a.originalWidthPx,
        originalHeightPx: a.originalHeightPx,
        effectiveDpi: a.effectiveDpi,
        meetsPrintDpi: a.meetsPrintDpi,
        metadataStripped: a.metadataStripped,
        isPublic: a.isPublic,
        sha256: a.sha256,
        signedUrl: a.signedUrl,
        createdAt: new Date(a.createdAt),
      })
      .onConflictDoUpdate({
        target: coverAssets.id,
        set: {
          signedUrl: a.signedUrl,
          effectiveDpi: a.effectiveDpi,
          meetsPrintDpi: a.meetsPrintDpi,
        },
      });

    return a;
  }

  public async getAsset(id: string): Promise<CoverAssetRecord | null> {
    const rows = await this.db.select().from(coverAssets).where(eq(coverAssets.id, id)).limit(1);
    if (!rows || rows.length === 0) return null;
    return this.mapAsset(rows[0]!);
  }

  public async listAssetsByBook(bookId: string): Promise<CoverAssetRecord[]> {
    const rows = await this.db
      .select()
      .from(coverAssets)
      .where(eq(coverAssets.bookId, bookId))
      .orderBy(desc(coverAssets.createdAt));

    return rows.map((r) => this.mapAsset(r));
  }

  private mapDesign(r: any): CoverDesignRecord {
    return {
      id: r.id,
      bookId: r.bookId,
      ownerId: r.ownerId,
      name: r.name,
      isActive: r.isActive,
      templateId: r.templateId,
      pageCount: r.pageCount,
      paperStock: r.paperStock,
      bindingType: r.bindingType,
      geometry: r.geometry,
      focalPoint: r.focalPoint,
      layers: r.layers ?? [],
      dpiReport: r.dpiReport,
      createdAt: new Date(r.createdAt).toISOString(),
      updatedAt: new Date(r.updatedAt).toISOString(),
    };
  }

  private mapAsset(r: any): CoverAssetRecord {
    return {
      id: r.id,
      bookId: r.bookId,
      ownerId: r.ownerId,
      filename: r.filename,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      widthPx: r.widthPx,
      heightPx: r.heightPx,
      originalWidthPx: r.originalWidthPx,
      originalHeightPx: r.originalHeightPx,
      effectiveDpi: r.effectiveDpi,
      meetsPrintDpi: r.meetsPrintDpi,
      metadataStripped: r.metadataStripped,
      isPublic: r.isPublic,
      sha256: r.sha256,
      signedUrl: r.signedUrl,
      createdAt: new Date(r.createdAt).toISOString(),
    };
  }
}

export class InMemoryCoverStudioDriver implements CoverStudioPersistenceDriver {
  private readonly designs = new Map<string, CoverDesignRecord>();
  private readonly assets = new Map<string, CoverAssetRecord>();

  public async saveDesign(d: CoverDesignRecord): Promise<CoverDesignRecord> {
    this.designs.set(d.bookId, JSON.parse(JSON.stringify(d)));
    return d;
  }
  public async getDesign(bookId: string): Promise<CoverDesignRecord | null> {
    const d = this.designs.get(bookId);
    return d ? JSON.parse(JSON.stringify(d)) : null;
  }
  public async saveAsset(a: CoverAssetRecord): Promise<CoverAssetRecord> {
    this.assets.set(a.id, JSON.parse(JSON.stringify(a)));
    return a;
  }
  public async getAsset(id: string): Promise<CoverAssetRecord | null> {
    const a = this.assets.get(id);
    return a ? JSON.parse(JSON.stringify(a)) : null;
  }
  public async listAssetsByBook(bookId: string): Promise<CoverAssetRecord[]> {
    return Array.from(this.assets.values())
      .filter((a) => a.bookId === bookId)
      .map((a) => JSON.parse(JSON.stringify(a)));
  }
}

export class CoverStudioPgRepository {
  private readonly driver: CoverStudioPersistenceDriver;

  constructor(driver?: CoverStudioPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleCoverStudioDriver(db);
    } else {
      this.driver = new InMemoryCoverStudioDriver();
    }
  }

  public async saveDesign(d: CoverDesignRecord) {
    return this.driver.saveDesign(d);
  }
  public async getDesign(bookId: string) {
    return this.driver.getDesign(bookId);
  }
  public async saveAsset(a: CoverAssetRecord) {
    return this.driver.saveAsset(a);
  }
  public async getAsset(id: string) {
    return this.driver.getAsset(id);
  }
  public async listAssets(bookId: string) {
    return this.driver.listAssetsByBook(bookId);
  }
}
