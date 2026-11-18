import { randomUUID } from 'node:crypto';
import {
  AppError,
  AssignJurorRequestSchema,
  CreateNominationCategoryRequestSchema,
  DR_PREFIX_REGEX,
  DeclareCoiRequestSchema,
  RegisterNomineeRequestSchema,
  SubmitJuryScoreRequestSchema,
  type AssignJurorRequest,
  type AwardCategorySpec,
  type CategoryTransparencySummary,
  type CreateNominationCategoryRequest,
  type DeclareCoiRequest,
  type JuryCoiDeclaration,
  type NamedJuror,
  type NominationRecord,
  type RegisterNomineeRequest,
  type SubmitJuryScoreRequest,
  type UserRole
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { NotificationService } from '../notifications/service';

export interface NominationActor {
  id: string;
  role: UserRole;
  email?: string;
}

const DISCLAIMER = 'Honorary recognition — not an academic degree' as const;

function isSuperAdmin(role: UserRole): boolean {
  return role === 'super_admin';
}

function cloneNomination(n: NominationRecord): NominationRecord {
  return { ...n, scores: n.scores.map((s) => ({ ...s })) };
}

/**
 * Free Award Nominations, Qrate Shortlisting & Named Jury Engine (P5-T06).
 * Strictly zero payment linked to nominations or winning; starts empty.
 */
export class NominationsEngine {
  private categories: Map<string, AwardCategorySpec> = new Map();
  private nominations: Map<string, NominationRecord> = new Map();
  private jurors: Map<string, NamedJuror> = new Map();
  private coiDeclarations: Map<string, JuryCoiDeclaration> = new Map();
  private readonly auditStore: InMemoryAuditStore;

  constructor(auditStore: InMemoryAuditStore = defaultAuditStore) {
    this.auditStore = auditStore;
  }

  public reset(): void {
    this.categories.clear();
    this.nominations.clear();
    this.jurors.clear();
    this.coiDeclarations.clear();
  }

  private coiKey(jurorUserId: string, nominationId: string): string {
    return `${jurorUserId}:${nominationId}`;
  }

  public createCategory(
    actor: NominationActor,
    rawInput: CreateNominationCategoryRequest
  ): AwardCategorySpec {
    if (!isSuperAdmin(actor.role)) {
      throw new AppError('Only Super Admin can create award nomination categories.', 403, 'FORBIDDEN');
    }

    const parsed = CreateNominationCategoryRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    if (DR_PREFIX_REGEX.test(parsed.data.title)) {
      throw new AppError(
        'Recognition titles must not include a "Dr." prefix (recognitions are not academic degrees).',
        400,
        'FORBIDDEN_TITLE_PREFIX'
      );
    }

    const cat: AwardCategorySpec = {
      id: randomUUID(),
      ...parsed.data,
      academicDegreeDisclaimer: DISCLAIMER,
      createdAt: new Date().toISOString()
    };
    this.categories.set(cat.id, cat);
    return { ...cat };
  }

  public registerCandidate(
    actor: NominationActor,
    rawInput: RegisterNomineeRequest
  ): NominationRecord {
    if (!isSuperAdmin(actor.role) && actor.role !== 'admin') {
      throw new AppError('Only admins can register award candidates.', 403, 'FORBIDDEN');
    }

    const parsed = RegisterNomineeRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const input = parsed.data;
    const cat = this.categories.get(input.categoryId);
    if (!cat || cat.eventId !== input.eventId) {
      throw new AppError('Award category not found for this event.', 404, 'CATEGORY_NOT_FOUND');
    }

    if (input.qrateScore < cat.minQrateScore) {
      throw new AppError(
        `Candidate Qrate score (${input.qrateScore}) is below category minimum (${cat.minQrateScore}).`,
        400,
        'QRATE_BELOW_THRESHOLD'
      );
    }

    const nowIso = new Date().toISOString();
    const record: NominationRecord = {
      id: randomUUID(),
      eventId: input.eventId,
      categoryId: input.categoryId,
      recognitionType: cat.recognitionType,
      nomineeUserId: input.nomineeUserId,
      nomineeName: input.nomineeName,
      nomineeEmail: input.nomineeEmail,
      publicationId: input.publicationId,
      publicationTitle: input.publicationTitle,
      stream: input.stream,
      topic: input.topic,
      qrateScore: input.qrateScore,
      publishedAt: input.publishedAt,
      status: 'candidate',
      paymentRequired: false,
      nominationFeeInr: 0,
      winningFeeInr: 0,
      academicDegreeDisclaimer: DISCLAIMER,
      scores: [],
      averageScore: null,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.nominations.set(record.id, record);
    return cloneNomination(record);
  }

  /**
   * Nominee search with Qrate range, stream, topic & date filters.
   * OWASP A01: jurors only see nominations in their assigned categories.
   */
  public searchNominations(
    actor: NominationActor,
    filter?: {
      eventId?: string;
      categoryId?: string;
      minQrate?: number;
      maxQrate?: number;
      stream?: string;
      topic?: string;
      publishedAfter?: string;
      publishedBefore?: string;
    }
  ): NominationRecord[] {
    const isAdmin = isSuperAdmin(actor.role) || actor.role === 'admin';
    const juror = Array.from(this.jurors.values()).find((j) => j.userId === actor.id);

    if (!isAdmin && !juror) {
      throw new AppError('Only admins or assigned jurors can search nominations.', 403, 'FORBIDDEN');
    }

    return Array.from(this.nominations.values())
      .filter((n) => {
        if (!isAdmin && (!juror || !juror.assignedCategoryIds.includes(n.categoryId))) {
          return false;
        }
        if (filter?.eventId && n.eventId !== filter.eventId) return false;
        if (filter?.categoryId && n.categoryId !== filter.categoryId) return false;
        if (filter?.minQrate !== undefined && n.qrateScore < filter.minQrate) return false;
        if (filter?.maxQrate !== undefined && n.qrateScore > filter.maxQrate) return false;
        if (filter?.stream && n.stream.toLowerCase() !== filter.stream.toLowerCase()) return false;
        if (filter?.topic && !n.topic.toLowerCase().includes(filter.topic.toLowerCase())) return false;
        if (filter?.publishedAfter && Date.parse(n.publishedAt) < Date.parse(filter.publishedAfter)) {
          return false;
        }
        if (filter?.publishedBefore && Date.parse(n.publishedAt) > Date.parse(filter.publishedBefore)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.qrateScore - a.qrateScore)
      .map(cloneNomination);
  }

  /**
   * Super Admin approves shortlist & sends FREE nomination email ("no payment required").
   */
  public async approveShortlistAndNotify(
    actor: NominationActor,
    nominationId: string,
    meta?: { ipAddress?: string }
  ): Promise<NominationRecord> {
    if (!isSuperAdmin(actor.role)) {
      throw new AppError('Only Super Admin can approve shortlists and dispatch nomination emails.', 403, 'FORBIDDEN');
    }

    const nom = this.nominations.get(nominationId);
    if (!nom) {
      throw new AppError(`Nomination '${nominationId}' not found.`, 404, 'NOMINATION_NOT_FOUND');
    }

    const cat = this.categories.get(nom.categoryId);
    nom.status = 'nominated';
    nom.updatedAt = new Date().toISOString();

    this.auditStore.append({
      actorId: actor.id,
      action: 'nomination_shortlisted',
      entityType: 'nomination',
      entityId: nom.id,
      metadata: {
        eventId: nom.eventId,
        categoryId: nom.categoryId,
        qrateScore: nom.qrateScore,
        paymentRequired: false
      },
      ipAddress: meta?.ipAddress
    });

    await NotificationService.notify({
      userId: nom.nomineeUserId,
      userEmail: nom.nomineeEmail,
      userName: nom.nomineeName,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `You are nominated: ${cat?.title ?? 'WAIMS Award'}`,
      message: `Congratulations! Your work "${nom.publicationTitle}" has been shortlisted and nominated for ${cat?.title ?? 'WAIMS Award'}. Nomination and winning are completely free — no fee or payment is required at any stage. (${DISCLAIMER}.)`,
      actionUrl: `/events/${nom.eventId}/transparency`,
      actionLabel: 'View award criteria & jury',
      channels: ['email', 'in_app']
    });

    return cloneNomination(nom);
  }

  public assignJuror(
    actor: NominationActor,
    rawInput: AssignJurorRequest,
    meta?: { ipAddress?: string }
  ): NamedJuror {
    if (!isSuperAdmin(actor.role)) {
      throw new AppError('Only Super Admin can appoint named jurors.', 403, 'FORBIDDEN');
    }

    const parsed = AssignJurorRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    for (const catId of parsed.data.assignedCategoryIds) {
      const cat = this.categories.get(catId);
      if (!cat || cat.eventId !== parsed.data.eventId) {
        throw new AppError(`Category '${catId}' not found for this event.`, 404, 'CATEGORY_NOT_FOUND');
      }
    }

    const juror: NamedJuror = {
      id: randomUUID(),
      ...parsed.data,
      createdAt: new Date().toISOString()
    };
    this.jurors.set(juror.id, juror);

    this.auditStore.append({
      actorId: actor.id,
      action: 'jury_assigned',
      entityType: 'named_juror',
      entityId: juror.id,
      metadata: {
        eventId: juror.eventId,
        jurorUserId: juror.userId,
        assignedCategoryIds: juror.assignedCategoryIds
      },
      ipAddress: meta?.ipAddress
    });

    return { ...juror, assignedCategoryIds: [...juror.assignedCategoryIds] };
  }

  public declareConflictOfInterest(
    actor: NominationActor,
    rawInput: DeclareCoiRequest,
    meta?: { ipAddress?: string }
  ): JuryCoiDeclaration {
    const parsed = DeclareCoiRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const nom = this.nominations.get(parsed.data.nominationId);
    if (!nom) {
      throw new AppError('Nomination not found.', 404, 'NOMINATION_NOT_FOUND');
    }

    const juror = Array.from(this.jurors.values()).find(
      (j) => j.userId === actor.id && j.assignedCategoryIds.includes(nom.categoryId)
    );
    if (!juror) {
      throw new AppError('You are not an assigned juror for this award category.', 403, 'FORBIDDEN');
    }

    const decl: JuryCoiDeclaration = {
      jurorUserId: actor.id,
      nominationId: nom.id,
      hasConflict: parsed.data.hasConflict,
      notes: parsed.data.notes,
      declaredAt: new Date().toISOString()
    };
    this.coiDeclarations.set(this.coiKey(actor.id, nom.id), decl);

    this.auditStore.append({
      actorId: actor.id,
      action: 'jury_coi_declared',
      entityType: 'nomination',
      entityId: nom.id,
      metadata: { hasConflict: decl.hasConflict, notes: decl.notes },
      ipAddress: meta?.ipAddress
    });

    return { ...decl };
  }

  public submitJuryScore(
    actor: NominationActor,
    nominationId: string,
    rawInput: SubmitJuryScoreRequest,
    meta?: { ipAddress?: string }
  ): NominationRecord {
    const nom = this.nominations.get(nominationId);
    if (!nom) {
      throw new AppError('Nomination not found.', 404, 'NOMINATION_NOT_FOUND');
    }
    if (nom.status !== 'nominated') {
      throw new AppError(
        `Only 'nominated' entries can be scored by the jury (current: '${nom.status}').`,
        409,
        'NOMINATION_NOT_SCORABLE'
      );
    }

    // OWASP A01: juror must be assigned to this category
    const juror = Array.from(this.jurors.values()).find(
      (j) => j.userId === actor.id && j.assignedCategoryIds.includes(nom.categoryId)
    );
    if (!juror) {
      throw new AppError('Only jurors assigned to this category can score this nominee.', 403, 'FORBIDDEN');
    }

    // Mandatory COI check before scoring
    const coi = this.coiDeclarations.get(this.coiKey(actor.id, nom.id));
    if (!coi) {
      throw new AppError(
        'Conflict-of-interest declaration is required before scoring a nominee.',
        409,
        'COI_DECLARATION_REQUIRED'
      );
    }
    if (coi.hasConflict) {
      throw new AppError(
        'Juror declared a conflict of interest and is recused from scoring this nominee.',
        409,
        'CONFLICT_OF_INTEREST'
      );
    }

    const parsed = SubmitJuryScoreRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const { originality, rigor, impact, comment } = parsed.data;
    const weightedScore = Math.round((originality * 0.35 + rigor * 0.35 + impact * 0.3) * 100) / 100;
    const nowIso = new Date().toISOString();

    const existingIdx = nom.scores.findIndex((s) => s.jurorUserId === actor.id);
    const entry = {
      jurorUserId: actor.id,
      jurorName: juror.fullName,
      nominationId: nom.id,
      originality,
      rigor,
      impact,
      weightedScore,
      comment,
      scoredAt: nowIso
    };
    if (existingIdx >= 0) {
      nom.scores[existingIdx] = entry;
    } else {
      nom.scores.push(entry);
    }

    const sum = nom.scores.reduce((acc, s) => acc + s.weightedScore, 0);
    nom.averageScore = Math.round((sum / nom.scores.length) * 100) / 100;
    nom.updatedAt = nowIso;

    this.auditStore.append({
      actorId: actor.id,
      action: 'jury_score_submitted',
      entityType: 'nomination',
      entityId: nom.id,
      metadata: { weightedScore, averageScore: nom.averageScore },
      ipAddress: meta?.ipAddress
    });

    return cloneNomination(nom);
  }

  /**
   * Derives winners strictly from recorded jury scores with deterministic tie-breaking:
   * 1. Highest jury averageScore
   * 2. Highest Qrate score
   * 3. Earliest publishedAt timestamp
   */
  public deriveWinners(
    actor: NominationActor,
    categoryId: string,
    winnerCount = 1,
    meta?: { ipAddress?: string }
  ): NominationRecord[] {
    if (!isSuperAdmin(actor.role)) {
      throw new AppError('Only Super Admin can finalize derived winners.', 403, 'FORBIDDEN');
    }

    const scored = Array.from(this.nominations.values()).filter(
      (n) => n.categoryId === categoryId && n.status === 'nominated' && n.averageScore !== null
    );
    if (scored.length === 0) {
      throw new AppError('No jury-scored nominations available in this category.', 400, 'NO_JURY_SCORES');
    }

    const ranked = [...scored].sort((a, b) => {
      if ((b.averageScore ?? 0) !== (a.averageScore ?? 0)) {
        return (b.averageScore ?? 0) - (a.averageScore ?? 0);
      }
      if (b.qrateScore !== a.qrateScore) {
        return b.qrateScore - a.qrateScore;
      }
      return Date.parse(a.publishedAt) - Date.parse(b.publishedAt);
    });

    const winners = ranked.slice(0, Math.max(1, winnerCount));
    const nowIso = new Date().toISOString();
    for (const w of winners) {
      w.status = 'winner';
      w.updatedAt = nowIso;
      this.auditStore.append({
        actorId: actor.id,
        action: 'nomination_winner_derived',
        entityType: 'nomination',
        entityId: w.id,
        metadata: {
          categoryId,
          averageScore: w.averageScore,
          qrateScore: w.qrateScore,
          paymentRequired: false
        },
        ipAddress: meta?.ipAddress
      });
    }

    return winners.map(cloneNomination);
  }

  /**
   * Public transparency payload: published criteria, named jury, nominee & winner counts (no private emails).
   */
  public getPublicTransparency(eventId?: string): CategoryTransparencySummary[] {
    const cats = Array.from(this.categories.values()).filter(
      (c) => !eventId || c.eventId === eventId
    );

    return cats.map((cat) => {
      const catNoms = Array.from(this.nominations.values()).filter(
        (n) => n.categoryId === cat.id && (n.status === 'nominated' || n.status === 'winner')
      );
      const winners = catNoms.filter((n) => n.status === 'winner');
      const namedJury = Array.from(this.jurors.values())
        .filter((j) => j.assignedCategoryIds.includes(cat.id))
        .map((j) => ({ fullName: j.fullName, affiliation: j.affiliation }));

      return {
        categoryId: cat.id,
        title: cat.title,
        recognitionType: cat.recognitionType,
        criteriaText: cat.criteriaText,
        minQrateScore: cat.minQrateScore,
        academicDegreeDisclaimer: DISCLAIMER,
        paymentRequired: false,
        namedJury,
        nomineeCount: catNoms.length,
        winnerCount: winners.length,
        winners: winners.map((w) => ({
          nominationId: w.id,
          nomineeName: w.nomineeName,
          publicationTitle: w.publicationTitle,
          averageScore: w.averageScore ?? 0
        }))
      };
    });
  }
}

export const defaultNominationsEngine = new NominationsEngine();
