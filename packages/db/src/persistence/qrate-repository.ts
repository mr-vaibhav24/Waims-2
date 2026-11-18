import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { AppError, type UserRole } from '@waims/types';
import { logAuditEvent } from '../audit';
import { createDbClient, type DbClient } from '../index';
import { qrateAssessments, qrateCards, qrateScores } from '../schema/qrate';

export interface PersistentQrateAssessmentRow {
  id: string;
  submissionId: string;
  assessorId: string | null;
  overallScore: number;
  gradeBand: string;
  status: 'draft' | 'confirmed' | 'published';
  createdAt: Date;
  confirmedAt: Date | null;
}

export interface PersistentQrateScoreRow {
  id: string;
  assessmentId: string;
  dimension: string;
  score: number;
  weight: number;
  evidenceQuote: string | null;
  rationale: string | null;
}

export interface PersistentQrateCardRow {
  id: string;
  publicationId: string;
  overallGrade: string;
  overallScore: number;
  radarScoresJson: string;
  badgeUrl: string | null;
  generatedAt: Date;
}

export interface QratePersistenceDriver {
  insertAssessment(row: Omit<PersistentQrateAssessmentRow, 'createdAt'>): Promise<PersistentQrateAssessmentRow>;
  findAssessmentById(id: string): Promise<PersistentQrateAssessmentRow | null>;
  listAssessments(): Promise<PersistentQrateAssessmentRow[]>;
  updateAssessment(
    id: string,
    patch: Partial<Pick<PersistentQrateAssessmentRow, 'assessorId' | 'overallScore' | 'gradeBand' | 'status' | 'confirmedAt'>>
  ): Promise<PersistentQrateAssessmentRow | null>;
  replaceScores(assessmentId: string, scores: Omit<PersistentQrateScoreRow, 'id' | 'assessmentId'>[]): Promise<PersistentQrateScoreRow[]>;
  listScores(assessmentId: string): Promise<PersistentQrateScoreRow[]>;
  insertCard(row: Omit<PersistentQrateCardRow, 'generatedAt'>): Promise<PersistentQrateCardRow>;
  findCardByPublicationId(publicationId: string): Promise<PersistentQrateCardRow | null>;
}

/**
 * Real PostgreSQL + Drizzle ORM driver for Qrate Assessments, Dimension Scores & Public Cards (Queue v5 Item 3 Domain 5).
 */
export class DrizzleQratePersistenceDriver implements QratePersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async insertAssessment(row: Omit<PersistentQrateAssessmentRow, 'createdAt'>) {
    const res = await this.db.insert(qrateAssessments).values(row).returning();
    return this.mapAssessment(res[0]!);
  }

  public async findAssessmentById(id: string) {
    const res = await this.db.select().from(qrateAssessments).where(eq(qrateAssessments.id, id)).limit(1);
    return res[0] ? this.mapAssessment(res[0]) : null;
  }

  public async listAssessments() {
    const res = await this.db.select().from(qrateAssessments).orderBy(desc(qrateAssessments.createdAt));
    return res.map((r) => this.mapAssessment(r));
  }

  public async updateAssessment(
    id: string,
    patch: Partial<Pick<PersistentQrateAssessmentRow, 'assessorId' | 'overallScore' | 'gradeBand' | 'status' | 'confirmedAt'>>
  ) {
    const res = await this.db
      .update(qrateAssessments)
      .set(patch)
      .where(eq(qrateAssessments.id, id))
      .returning();
    return res[0] ? this.mapAssessment(res[0]) : null;
  }

  public async replaceScores(
    assessmentId: string,
    scores: Omit<PersistentQrateScoreRow, 'id' | 'assessmentId'>[]
  ) {
    await this.db.delete(qrateScores).where(eq(qrateScores.assessmentId, assessmentId));
    if (scores.length === 0) return [];
    const inserted = await this.db
      .insert(qrateScores)
      .values(scores.map((s) => ({ ...s, assessmentId })))
      .returning();
    return inserted;
  }

  public async listScores(assessmentId: string) {
    return this.db.select().from(qrateScores).where(eq(qrateScores.assessmentId, assessmentId));
  }

  public async insertCard(row: Omit<PersistentQrateCardRow, 'generatedAt'>) {
    const res = await this.db.insert(qrateCards).values(row).returning();
    return res[0]!;
  }

  public async findCardByPublicationId(publicationId: string) {
    const res = await this.db
      .select()
      .from(qrateCards)
      .where(eq(qrateCards.publicationId, publicationId))
      .orderBy(desc(qrateCards.generatedAt))
      .limit(1);
    return res[0] ?? null;
  }

  private mapAssessment(r: typeof qrateAssessments.$inferSelect): PersistentQrateAssessmentRow {
    return {
      id: r.id,
      submissionId: r.submissionId,
      assessorId: r.assessorId,
      overallScore: r.overallScore,
      gradeBand: r.gradeBand,
      status: r.status as 'draft' | 'confirmed' | 'published',
      createdAt: r.createdAt,
      confirmedAt: r.confirmedAt
    };
  }
}

export interface QrateActor {
  id: string;
  role: UserRole;
}

const ASSESSOR_ROLES: ReadonlySet<UserRole> = new Set(['qrate_assessor', 'admin', 'super_admin']);

function scoreToBand(score: number): string {
  if (score >= 95) return 'A+++';
  if (score >= 90) return 'A++';
  if (score >= 85) return 'A+';
  if (score >= 80) return 'A';
  if (score >= 75) return 'B++';
  if (score >= 70) return 'B+';
  return 'B';
}

/**
 * Persistent Qrate Repository (Queue v5 Item 3 Domain 5).
 * Strictly requires assessor confirmation before any public Qrate Card is generated.
 */
export class PostgresQrateRepository {
  constructor(private readonly driver: QratePersistenceDriver) {}

  public async createDraftAssessment(
    actor: QrateActor,
    input: {
      submissionId: string;
      scores: Array<{
        dimension: string;
        score: number;
        weight?: number;
        evidenceQuote?: string | null;
        rationale?: string | null;
      }>;
    }
  ): Promise<{ assessment: PersistentQrateAssessmentRow; scores: PersistentQrateScoreRow[] }> {
    if (!ASSESSOR_ROLES.has(actor.role)) {
      throw new AppError('Forbidden: only Qrate assessors or admins can create assessments', 403, 'FORBIDDEN');
    }

    const totalWeight = input.scores.reduce((acc, s) => acc + (s.weight ?? 1), 0) || 1;
    const weightedAvg =
      (input.scores.reduce((acc, s) => acc + s.score * (s.weight ?? 1), 0) / totalWeight) * 10;
    const overallScore = Math.round(weightedAvg * 10) / 10;

    const assessment = await this.driver.insertAssessment({
      id: crypto.randomUUID(),
      submissionId: input.submissionId,
      assessorId: null,
      overallScore,
      gradeBand: scoreToBand(overallScore),
      status: 'draft',
      confirmedAt: null
    });

    const scores = await this.driver.replaceScores(
      assessment.id,
      input.scores.map((s) => ({
        dimension: s.dimension,
        score: s.score,
        weight: s.weight ?? 1,
        evidenceQuote: s.evidenceQuote ?? null,
        rationale: s.rationale ?? null
      }))
    );

    return { assessment, scores };
  }

  public async confirmAndPublishCard(
    actor: QrateActor,
    assessmentId: string,
    publicationId: string,
    override?: { overallScore?: number; rationale?: string }
  ): Promise<{ assessment: PersistentQrateAssessmentRow; card: PersistentQrateCardRow }> {
    if (!ASSESSOR_ROLES.has(actor.role)) {
      throw new AppError('Forbidden: only Qrate assessors or admins can confirm grades', 403, 'FORBIDDEN');
    }

    const existing = await this.driver.findAssessmentById(assessmentId);
    if (!existing) {
      throw new AppError('Qrate assessment not found', 404, 'ASSESSMENT_NOT_FOUND');
    }

    const finalScore = override?.overallScore ?? existing.overallScore;
    const finalBand = scoreToBand(finalScore);
    const confirmedAt = new Date();

    const updated = (await this.driver.updateAssessment(assessmentId, {
      assessorId: actor.id,
      overallScore: finalScore,
      gradeBand: finalBand,
      status: 'confirmed',
      confirmedAt
    }))!;

    const scores = await this.driver.listScores(assessmentId);
    const card = await this.driver.insertCard({
      id: crypto.randomUUID(),
      publicationId,
      overallGrade: finalBand,
      overallScore: finalScore,
      radarScoresJson: JSON.stringify(
        scores.map((s) => ({ dimension: s.dimension, score: s.score, weight: s.weight }))
      ),
      badgeUrl: `/api/v1/qrate/${encodeURIComponent(publicationId)}`
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'qrate_override',
      resourceType: 'qrate_assessment',
      resourceId: assessmentId,
      details: {
        publicationId,
        finalScore,
        finalBand,
        rationale: override?.rationale
      }
    });

    return { assessment: updated, card };
  }

  public async getPublicConfirmedCard(publicationId: string): Promise<PersistentQrateCardRow | null> {
    return this.driver.findCardByPublicationId(publicationId);
  }
}

export function createPostgresQrateRepository(connectionString?: string): PostgresQrateRepository {
  const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new AppError('DATABASE_URL is required for PostgreSQL Qrate persistence', 500, 'MISSING_DATABASE_URL');
  }
  return new PostgresQrateRepository(new DrizzleQratePersistenceDriver(createDbClient(url)));
}
