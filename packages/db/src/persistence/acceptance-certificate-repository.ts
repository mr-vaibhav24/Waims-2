import { eq, desc } from 'drizzle-orm';
import type { AcceptanceCertificateRecord } from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import { acceptanceCertificates } from '../schema/lane-b-stores';

export interface AcceptanceCertificatePersistenceDriver {
  saveCertificate(record: AcceptanceCertificateRecord): Promise<AcceptanceCertificateRecord>;
  getByRegistrationNumber(regNo: string): Promise<AcceptanceCertificateRecord | null>;
  getBySubmissionId(submissionId: string): Promise<AcceptanceCertificateRecord | null>;
  listCertificates(): Promise<AcceptanceCertificateRecord[]>;
}

export class DrizzleAcceptanceCertificateDriver implements AcceptanceCertificatePersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveCertificate(record: AcceptanceCertificateRecord): Promise<AcceptanceCertificateRecord> {
    await this.db
      .insert(acceptanceCertificates)
      .values({
        id: record.id,
        registrationNumber: record.registrationNumber,
        submissionId: record.submissionId,
        publicationId: record.publicationId,
        title: record.title,
        workType: record.workType,
        authors: record.authors,
        approvingRole: record.approvingRole,
        peerReviewed: record.peerReviewed,
        isbn: record.isbn ?? undefined,
        doi: record.doi ?? undefined,
        acceptedAt: new Date(record.acceptedAt),
        verifyUrl: record.verifyUrl,
        qrPayload: record.qrPayload,
        badgeCredentialId: record.badgeCredentialId ?? undefined,
        status: record.status,
        revokedAt: record.revokedAt ? new Date(record.revokedAt) : undefined,
        revokedBy: record.revokedBy ?? undefined,
        revocationReason: record.revocationReason ?? undefined,
        issuedBy: record.issuedBy,
        issuedAt: new Date(record.issuedAt),
      })
      .onConflictDoUpdate({
        target: acceptanceCertificates.id,
        set: {
          status: record.status,
          revokedAt: record.revokedAt ? new Date(record.revokedAt) : undefined,
          revokedBy: record.revokedBy ?? undefined,
          revocationReason: record.revocationReason ?? undefined,
          isbn: record.isbn ?? undefined,
          doi: record.doi ?? undefined,
        },
      });

    return record;
  }

  public async getByRegistrationNumber(regNo: string): Promise<AcceptanceCertificateRecord | null> {
    const rows = await this.db
      .select()
      .from(acceptanceCertificates)
      .where(eq(acceptanceCertificates.registrationNumber, regNo))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]!);
  }

  public async getBySubmissionId(submissionId: string): Promise<AcceptanceCertificateRecord | null> {
    const rows = await this.db
      .select()
      .from(acceptanceCertificates)
      .where(eq(acceptanceCertificates.submissionId, submissionId))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]!);
  }

  public async listCertificates(): Promise<AcceptanceCertificateRecord[]> {
    const rows = await this.db
      .select()
      .from(acceptanceCertificates)
      .orderBy(desc(acceptanceCertificates.issuedAt));

    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(r: any): AcceptanceCertificateRecord {
    return {
      id: r.id,
      registrationNumber: r.registrationNumber,
      submissionId: r.submissionId,
      publicationId: r.publicationId,
      title: r.title,
      workType: r.workType,
      authors: r.authors,
      approvingRole: r.approvingRole,
      peerReviewed: r.peerReviewed,
      isbn: r.isbn,
      doi: r.doi,
      acceptedAt: new Date(r.acceptedAt).toISOString(),
      verifyUrl: r.verifyUrl,
      qrPayload: r.qrPayload,
      badgeCredentialId: r.badgeCredentialId,
      status: r.status,
      revokedAt: r.revokedAt ? new Date(r.revokedAt).toISOString() : null,
      revokedBy: r.revokedBy,
      revocationReason: r.revocationReason,
      issuedBy: r.issuedBy,
      issuedAt: new Date(r.issuedAt).toISOString(),
    };
  }
}

export class InMemoryAcceptanceCertificateDriver implements AcceptanceCertificatePersistenceDriver {
  private readonly certs = new Map<string, AcceptanceCertificateRecord>();

  public async saveCertificate(record: AcceptanceCertificateRecord): Promise<AcceptanceCertificateRecord> {
    this.certs.set(record.id, JSON.parse(JSON.stringify(record)));
    this.certs.set(`reg_${record.registrationNumber}`, JSON.parse(JSON.stringify(record)));
    this.certs.set(`sub_${record.submissionId}`, JSON.parse(JSON.stringify(record)));
    return record;
  }

  public async getByRegistrationNumber(regNo: string): Promise<AcceptanceCertificateRecord | null> {
    const c = this.certs.get(`reg_${regNo}`);
    return c ? JSON.parse(JSON.stringify(c)) : null;
  }

  public async getBySubmissionId(submissionId: string): Promise<AcceptanceCertificateRecord | null> {
    const c = this.certs.get(`sub_${submissionId}`);
    return c ? JSON.parse(JSON.stringify(c)) : null;
  }

  public async listCertificates(): Promise<AcceptanceCertificateRecord[]> {
    return Array.from(this.certs.values())
      .filter((c, idx, arr) => arr.findIndex((x) => x.id === c.id) === idx)
      .map((c) => JSON.parse(JSON.stringify(c)));
  }
}

export class AcceptanceCertificatePgRepository {
  private readonly driver: AcceptanceCertificatePersistenceDriver;

  constructor(driver?: AcceptanceCertificatePersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleAcceptanceCertificateDriver(db);
    } else {
      this.driver = new InMemoryAcceptanceCertificateDriver();
    }
  }

  public async save(record: AcceptanceCertificateRecord) {
    return this.driver.saveCertificate(record);
  }
  public async getByRegNo(regNo: string) {
    return this.driver.getByRegistrationNumber(regNo);
  }
  public async getBySubmission(subId: string) {
    return this.driver.getBySubmissionId(subId);
  }
  public async list() {
    return this.driver.listCertificates();
  }
}
