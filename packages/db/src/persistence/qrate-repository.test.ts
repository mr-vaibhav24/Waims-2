import { describe, it, expect } from 'vitest';
import {
  PostgresQrateRepository,
  type PersistentQrateAssessmentRow,
  type PersistentQrateCardRow,
  type PersistentQrateScoreRow,
  type QratePersistenceDriver
} from './qrate-repository';

class SimulatedQrateDriver implements QratePersistenceDriver {
  public assessments = new Map<string, PersistentQrateAssessmentRow>();
  public scores = new Map<string, PersistentQrateScoreRow[]>();
  public cards = new Map<string, PersistentQrateCardRow>();

  public async insertAssessment(row: Omit<PersistentQrateAssessmentRow, 'createdAt'>) {
    const created: PersistentQrateAssessmentRow = { ...row, createdAt: new Date() };
    this.assessments.set(created.id, created);
    return { ...created };
  }
  public async findAssessmentById(id: string) {
    const a = this.assessments.get(id);
    return a ? { ...a } : null;
  }
  public async listAssessments() {
    return Array.from(this.assessments.values());
  }
  public async updateAssessment(
    id: string,
    patch: Partial<Pick<PersistentQrateAssessmentRow, 'assessorId' | 'overallScore' | 'gradeBand' | 'status' | 'confirmedAt'>>
  ) {
    const a = this.assessments.get(id);
    if (!a) return null;
    const updated = { ...a, ...patch };
    this.assessments.set(id, updated);
    return { ...updated };
  }
  public async replaceScores(assessmentId: string, rows: Omit<PersistentQrateScoreRow, 'id' | 'assessmentId'>[]) {
    const saved = rows.map((r, i) => ({ ...r, id: `sc-${i}`, assessmentId }));
    this.scores.set(assessmentId, saved);
    return saved;
  }
  public async listScores(assessmentId: string) {
    return this.scores.get(assessmentId) ?? [];
  }
  public async insertCard(row: Omit<PersistentQrateCardRow, 'generatedAt'>) {
    const created: PersistentQrateCardRow = { ...row, generatedAt: new Date() };
    this.cards.set(created.publicationId, created);
    return { ...created };
  }
  public async findCardByPublicationId(publicationId: string) {
    const c = this.cards.get(publicationId);
    return c ? { ...c } : null;
  }
}

describe('PostgresQrateRepository (Queue v5 Item 3 — Qrate Persistence)', () => {
  it('enforces assessor-only confirmation before publishing persistent Qrate card', async () => {
    const db = new SimulatedQrateDriver();
    const repo = new PostgresQrateRepository(db);

    const author = { id: 'author-1', role: 'author' as const };
    const assessor = { id: 'assessor-1', role: 'qrate_assessor' as const };

    await expect(
      repo.createDraftAssessment(author, {
        submissionId: 'sub-1',
        scores: [{ dimension: 'research_depth', score: 9 }]
      })
    ).rejects.toMatchObject({ statusCode: 403 });

    const { assessment } = await repo.createDraftAssessment(assessor, {
      submissionId: 'sub-1',
      scores: [
        { dimension: 'research_depth', score: 9, weight: 1 },
        { dimension: 'innovation', score: 8, weight: 1 }
      ]
    });
    expect(assessment.status).toBe('draft');
    expect(await repo.getPublicConfirmedCard('pub-1')).toBeNull();

    // Confirm grade -> persists Qrate Card across restart
    const confirmed = await repo.confirmAndPublishCard(assessor, assessment.id, 'pub-1');
    expect(confirmed.assessment.status).toBe('confirmed');
    expect(confirmed.card.overallGrade).toBe('A+');

    const restarted = new PostgresQrateRepository(db);
    const card = await restarted.getPublicConfirmedCard('pub-1');
    expect(card?.overallScore).toBe(85);
  });
});
