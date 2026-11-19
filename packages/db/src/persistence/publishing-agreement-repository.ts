import { eq, desc } from 'drizzle-orm';
import type {
  PublishingAgreementVersion,
  AgreementAcceptanceRecord,
  PublishingOrderRecord,
} from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import {
  publishingAgreementVersions,
  agreementAcceptances,
  publishingOrders,
} from '../schema/lane-b-stores';

export interface PublishingAgreementPersistenceDriver {
  saveAgreementVersion(version: PublishingAgreementVersion): Promise<PublishingAgreementVersion>;
  getAgreementVersion(version: string): Promise<PublishingAgreementVersion | null>;
  listAgreementVersions(): Promise<PublishingAgreementVersion[]>;
  saveAcceptance(record: AgreementAcceptanceRecord): Promise<AgreementAcceptanceRecord>;
  getAcceptanceBySubmission(submissionId: string): Promise<AgreementAcceptanceRecord | null>;
  saveOrder(order: PublishingOrderRecord): Promise<PublishingOrderRecord>;
  getOrderBySubmission(submissionId: string): Promise<PublishingOrderRecord | null>;
  getOrderById(id: string): Promise<PublishingOrderRecord | null>;
}

export class DrizzlePublishingAgreementDriver implements PublishingAgreementPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveAgreementVersion(v: PublishingAgreementVersion): Promise<PublishingAgreementVersion> {
    await this.db
      .insert(publishingAgreementVersions)
      .values({
        version: v.version,
        title: v.title,
        plainSummary: v.plainSummary,
        bodyMarkdown: v.bodyMarkdown,
        sha256Checksum: v.sha256Checksum,
        legalStatus: v.legalStatus,
        isNotForProduction: v.isNotForProduction,
        effectiveFrom: new Date(v.effectiveFrom),
        updatedBy: v.updatedBy,
      })
      .onConflictDoUpdate({
        target: publishingAgreementVersions.version,
        set: {
          title: v.title,
          plainSummary: v.plainSummary,
          bodyMarkdown: v.bodyMarkdown,
          sha256Checksum: v.sha256Checksum,
          legalStatus: v.legalStatus,
          isNotForProduction: v.isNotForProduction,
          effectiveFrom: new Date(v.effectiveFrom),
          updatedBy: v.updatedBy,
        },
      });

    return v;
  }

  public async getAgreementVersion(version: string): Promise<PublishingAgreementVersion | null> {
    const rows = await this.db
      .select()
      .from(publishingAgreementVersions)
      .where(eq(publishingAgreementVersions.version, version))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    const r = rows[0]!;
    return {
      version: r.version,
      title: r.title,
      plainSummary: r.plainSummary as string[],
      bodyMarkdown: r.bodyMarkdown,
      sha256Checksum: r.sha256Checksum,
      legalStatus: r.legalStatus as any,
      isNotForProduction: r.isNotForProduction,
      effectiveFrom: new Date(r.effectiveFrom).toISOString(),
      updatedBy: r.updatedBy,
    };
  }

  public async listAgreementVersions(): Promise<PublishingAgreementVersion[]> {
    const rows = await this.db
      .select()
      .from(publishingAgreementVersions)
      .orderBy(desc(publishingAgreementVersions.effectiveFrom));

    return rows.map((r) => ({
      version: r.version,
      title: r.title,
      plainSummary: r.plainSummary as string[],
      bodyMarkdown: r.bodyMarkdown,
      sha256Checksum: r.sha256Checksum,
      legalStatus: r.legalStatus as any,
      isNotForProduction: r.isNotForProduction,
      effectiveFrom: new Date(r.effectiveFrom).toISOString(),
      updatedBy: r.updatedBy,
    }));
  }

  public async saveAcceptance(a: AgreementAcceptanceRecord): Promise<AgreementAcceptanceRecord> {
    await this.db
      .insert(agreementAcceptances)
      .values({
        id: a.id,
        userId: a.userId,
        userName: a.userName,
        submissionId: a.submissionId,
        publicationId: a.publicationId,
        agreementVersion: a.agreementVersion,
        agreementChecksum: a.agreementChecksum,
        acceptedAt: new Date(a.acceptedAt),
        ipAddress: a.ipAddress ?? undefined,
        userAgent: a.userAgent ?? undefined,
      })
      .onConflictDoUpdate({
        target: agreementAcceptances.id,
        set: {
          agreementVersion: a.agreementVersion,
          agreementChecksum: a.agreementChecksum,
          acceptedAt: new Date(a.acceptedAt),
          ipAddress: a.ipAddress ?? undefined,
          userAgent: a.userAgent ?? undefined,
        },
      });
    return a;
  }

  public async getAcceptanceBySubmission(submissionId: string): Promise<AgreementAcceptanceRecord | null> {
    const rows = await this.db
      .select()
      .from(agreementAcceptances)
      .where(eq(agreementAcceptances.submissionId, submissionId))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    const r = rows[0]!;
    return {
      id: r.id,
      userId: r.userId,
      userName: r.userName,
      submissionId: r.submissionId,
      publicationId: r.publicationId,
      agreementVersion: r.agreementVersion,
      agreementChecksum: r.agreementChecksum,
      acceptedAt: new Date(r.acceptedAt).toISOString(),
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
    };
  }

  public async saveOrder(o: PublishingOrderRecord): Promise<PublishingOrderRecord> {
    await this.db
      .insert(publishingOrders)
      .values({
        id: o.id,
        submissionId: o.submissionId,
        publicationId: o.publicationId,
        authorId: o.authorId,
        planId: o.planId,
        planName: o.planName,
        baseAmountInr: o.baseAmountInr,
        gstAmountInr: o.gstAmountInr,
        totalAmountInr: o.totalAmountInr,
        agreementAcceptanceId: o.agreementAcceptanceId,
        agreementVersion: o.agreementVersion,
        paymentReference: o.paymentReference,
        status: o.status,
        isbnStatus: o.isbnStatus,
        isbn: o.isbn ?? undefined,
        isPubliclyVisible: o.isPubliclyVisible,
        paidAt: new Date(o.paidAt),
        publishedAt: o.publishedAt ? new Date(o.publishedAt) : undefined,
        breachCancellation: o.breachCancellation as any,
      })
      .onConflictDoUpdate({
        target: publishingOrders.id,
        set: {
          status: o.status,
          isbnStatus: o.isbnStatus,
          isbn: o.isbn ?? undefined,
          isPubliclyVisible: o.isPubliclyVisible,
          publishedAt: o.publishedAt ? new Date(o.publishedAt) : undefined,
          breachCancellation: o.breachCancellation as any,
        },
      });
    return o;
  }

  public async getOrderBySubmission(submissionId: string): Promise<PublishingOrderRecord | null> {
    const rows = await this.db
      .select()
      .from(publishingOrders)
      .where(eq(publishingOrders.submissionId, submissionId))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapOrder(rows[0]!);
  }

  public async getOrderById(id: string): Promise<PublishingOrderRecord | null> {
    const rows = await this.db.select().from(publishingOrders).where(eq(publishingOrders.id, id)).limit(1);
    if (!rows || rows.length === 0) return null;
    return this.mapOrder(rows[0]!);
  }

  private mapOrder(r: any): PublishingOrderRecord {
    return {
      id: r.id,
      submissionId: r.submissionId,
      publicationId: r.publicationId,
      authorId: r.authorId,
      planId: r.planId,
      planName: r.planName,
      baseAmountInr: r.baseAmountInr,
      gstAmountInr: r.gstAmountInr,
      totalAmountInr: r.totalAmountInr,
      agreementAcceptanceId: r.agreementAcceptanceId,
      agreementVersion: r.agreementVersion,
      paymentReference: r.paymentReference,
      status: r.status,
      isbnStatus: r.isbnStatus,
      isbn: r.isbn,
      isPubliclyVisible: r.isPubliclyVisible,
      paidAt: new Date(r.paidAt).toISOString(),
      publishedAt: r.publishedAt ? new Date(r.publishedAt).toISOString() : null,
      breachCancellation: r.breachCancellation,
    };
  }
}

export class InMemoryPublishingAgreementDriver implements PublishingAgreementPersistenceDriver {
  private readonly versions = new Map<string, PublishingAgreementVersion>();
  private readonly acceptances = new Map<string, AgreementAcceptanceRecord>();
  private readonly orders = new Map<string, PublishingOrderRecord>();

  public async saveAgreementVersion(v: PublishingAgreementVersion): Promise<PublishingAgreementVersion> {
    this.versions.set(v.version, JSON.parse(JSON.stringify(v)));
    return v;
  }
  public async getAgreementVersion(version: string): Promise<PublishingAgreementVersion | null> {
    const v = this.versions.get(version);
    return v ? JSON.parse(JSON.stringify(v)) : null;
  }
  public async listAgreementVersions(): Promise<PublishingAgreementVersion[]> {
    return Array.from(this.versions.values()).map((v) => JSON.parse(JSON.stringify(v)));
  }
  public async saveAcceptance(a: AgreementAcceptanceRecord): Promise<AgreementAcceptanceRecord> {
    this.acceptances.set(a.submissionId, JSON.parse(JSON.stringify(a)));
    return a;
  }
  public async getAcceptanceBySubmission(submissionId: string): Promise<AgreementAcceptanceRecord | null> {
    const a = this.acceptances.get(submissionId);
    return a ? JSON.parse(JSON.stringify(a)) : null;
  }
  public async saveOrder(o: PublishingOrderRecord): Promise<PublishingOrderRecord> {
    this.orders.set(o.id, JSON.parse(JSON.stringify(o)));
    this.orders.set(`sub_${o.submissionId}`, JSON.parse(JSON.stringify(o)));
    return o;
  }
  public async getOrderBySubmission(submissionId: string): Promise<PublishingOrderRecord | null> {
    const o = this.orders.get(`sub_${submissionId}`);
    return o ? JSON.parse(JSON.stringify(o)) : null;
  }
  public async getOrderById(id: string): Promise<PublishingOrderRecord | null> {
    const o = this.orders.get(id);
    return o ? JSON.parse(JSON.stringify(o)) : null;
  }
}

export class PublishingAgreementPgRepository {
  private readonly driver: PublishingAgreementPersistenceDriver;

  constructor(driver?: PublishingAgreementPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzlePublishingAgreementDriver(db);
    } else {
      this.driver = new InMemoryPublishingAgreementDriver();
    }
  }

  public async saveVersion(v: PublishingAgreementVersion) {
    return this.driver.saveAgreementVersion(v);
  }
  public async getVersion(version: string) {
    return this.driver.getAgreementVersion(version);
  }
  public async listVersions() {
    return this.driver.listAgreementVersions();
  }
  public async saveAcceptance(a: AgreementAcceptanceRecord) {
    return this.driver.saveAcceptance(a);
  }
  public async getAcceptance(subId: string) {
    return this.driver.getAcceptanceBySubmission(subId);
  }
  public async saveOrder(o: PublishingOrderRecord) {
    return this.driver.saveOrder(o);
  }
  public async getOrderBySubmission(subId: string) {
    return this.driver.getOrderBySubmission(subId);
  }
  public async getOrderById(id: string) {
    return this.driver.getOrderById(id);
  }
}
