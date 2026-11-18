import { describe, it, expect, beforeEach } from 'vitest';
import { NominationsEngine, type NominationActor } from './nominations-engine';
import { InMemoryAuditStore } from '../audit';
import { EmailChannelAdapter } from '../notifications/email';

const SUPER_ADMIN: NominationActor = { id: 'sa-1', role: 'super_admin' };
const JUROR_A: NominationActor = { id: 'juror-a', role: 'qrate_assessor' };
const JUROR_B: NominationActor = { id: 'juror-b', role: 'qrate_assessor' };
const READER: NominationActor = { id: 'reader-1', role: 'reader' };

describe('P5-T06 Free Award Nominations & Named Jury', () => {
  let auditStore: InMemoryAuditStore;
  let engine: NominationsEngine;

  beforeEach(() => {
    auditStore = new InMemoryAuditStore();
    engine = new NominationsEngine(auditStore);
    EmailChannelAdapter.reset();
  });

  it('rejects "Dr." prefix in recognition titles and enforces Qrate minimum threshold', () => {
    expect(() =>
      engine.createCategory(SUPER_ADMIN, {
        eventId: 'evt-2026',
        title: 'Dr. Fellow of WAIMS',
        recognitionType: 'fellow_of_waims',
        criteriaText: 'Awarded to peer-reviewed authors achieving Qrate A or above across three years.',
        minQrateScore: 80
      })
    ).toThrow(/Dr\./i);

    const cat = engine.createCategory(SUPER_ADMIN, {
      eventId: 'evt-2026',
      title: 'Fellow of WAIMS — Engineering',
      recognitionType: 'fellow_of_waims',
      criteriaText: 'Awarded to peer-reviewed engineering scholars achieving Qrate >= 80.',
      minQrateScore: 80
    });
    expect(cat.academicDegreeDisclaimer).toMatch(/not an academic degree/i);

    expect(() =>
      engine.registerCandidate(SUPER_ADMIN, {
        eventId: 'evt-2026',
        categoryId: cat.id,
        nomineeUserId: 'u1',
        nomineeName: 'Candidate Low',
        nomineeEmail: 'low@uni.edu',
        publicationId: 'pub-1',
        publicationTitle: 'Low Qrate Work',
        stream: 'Engineering',
        topic: 'Robotics',
        qrateScore: 65,
        publishedAt: '2026-06-01T00:00:00Z'
      })
    ).toThrow(/below category minimum/i);
  });

  it('executes free shortlist -> named jury COI & category isolation -> deterministic tie-break -> public transparency', async () => {
    const catEng = engine.createCategory(SUPER_ADMIN, {
      eventId: 'evt-2026',
      title: 'Award of Excellence in Engineering',
      recognitionType: 'award_of_excellence',
      criteriaText: 'Peer-reviewed engineering research scored by an independent named jury.',
      minQrateScore: 75
    });
    const catMed = engine.createCategory(SUPER_ADMIN, {
      eventId: 'evt-2026',
      title: 'Award of Excellence in Medicine',
      recognitionType: 'award_of_excellence',
      criteriaText: 'Peer-reviewed medical research scored by an independent named jury.',
      minQrateScore: 75
    });

    const n1 = engine.registerCandidate(SUPER_ADMIN, {
      eventId: 'evt-2026',
      categoryId: catEng.id,
      nomineeUserId: 'author-1',
      nomineeName: 'Ananya Verma',
      nomineeEmail: 'ananya@uni.edu',
      publicationId: 'pub-1',
      publicationTitle: 'Photonic Interconnects',
      stream: 'Engineering',
      topic: 'Photonics',
      qrateScore: 91,
      publishedAt: '2026-05-01T00:00:00Z'
    });
    const n2 = engine.registerCandidate(SUPER_ADMIN, {
      eventId: 'evt-2026',
      categoryId: catEng.id,
      nomineeUserId: 'author-2',
      nomineeName: 'Rohan Nair',
      nomineeEmail: 'rohan@uni.edu',
      publicationId: 'pub-2',
      publicationTitle: 'Quantum Photonics Arrays',
      stream: 'Engineering',
      topic: 'Photonics',
      qrateScore: 85,
      publishedAt: '2026-04-01T00:00:00Z'
    });
    const nMed = engine.registerCandidate(SUPER_ADMIN, {
      eventId: 'evt-2026',
      categoryId: catMed.id,
      nomineeUserId: 'author-3',
      nomineeName: 'Meera Iyer',
      nomineeEmail: 'meera@med.edu',
      publicationId: 'pub-3',
      publicationTitle: 'Clinical Biomarkers',
      stream: 'Medicine',
      topic: 'Oncology',
      qrateScore: 88,
      publishedAt: '2026-05-01T00:00:00Z'
    });

    // Zero payment flags enforced
    expect(n1.paymentRequired).toBe(false);
    expect(n1.nominationFeeInr).toBe(0);
    expect(n1.winningFeeInr).toBe(0);

    // Shortlist & notify
    await engine.approveShortlistAndNotify(SUPER_ADMIN, n1.id);
    await engine.approveShortlistAndNotify(SUPER_ADMIN, n2.id);
    await engine.approveShortlistAndNotify(SUPER_ADMIN, nMed.id);
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(3);

    // Assign Juror A to Engineering ONLY, Juror B to Medicine ONLY
    engine.assignJuror(SUPER_ADMIN, {
      eventId: 'evt-2026',
      userId: JUROR_A.id,
      fullName: 'Prof. S. Kulkarni',
      affiliation: 'IIT Bombay',
      assignedCategoryIds: [catEng.id]
    });
    engine.assignJuror(SUPER_ADMIN, {
      eventId: 'evt-2026',
      userId: JUROR_B.id,
      fullName: 'Prof. R. Sen',
      affiliation: 'AIIMS Delhi',
      assignedCategoryIds: [catMed.id]
    });

    // OWASP A01: Juror A sees ONLY Engineering nominees; cannot score Medicine
    expect(engine.searchNominations(JUROR_A).map((n) => n.categoryId)).toEqual([catEng.id, catEng.id]);
    expect(() => engine.searchNominations(READER)).toThrow(/admins or assigned jurors/i);
    expect(() =>
      engine.submitJuryScore(JUROR_A, nMed.id, { originality: 90, rigor: 90, impact: 90 })
    ).toThrow(/assigned to this category/i);

    // COI required before scoring
    expect(() =>
      engine.submitJuryScore(JUROR_A, n1.id, { originality: 90, rigor: 90, impact: 90 })
    ).toThrow(/Conflict-of-interest declaration is required/i);

    // COI with conflict=true blocks scoring
    engine.declareConflictOfInterest(JUROR_B, {
      nominationId: nMed.id,
      hasConflict: true,
      notes: 'Co-author on prior grant'
    });
    expect(() =>
      engine.submitJuryScore(JUROR_B, nMed.id, { originality: 95, rigor: 95, impact: 95 })
    ).toThrow(/recused/i);

    // Juror A clears COI and gives identical jury scores (90) to n1 and n2 -> tie broken by Qrate (91 > 85)
    engine.declareConflictOfInterest(JUROR_A, { nominationId: n1.id, hasConflict: false });
    engine.declareConflictOfInterest(JUROR_A, { nominationId: n2.id, hasConflict: false });
    engine.submitJuryScore(JUROR_A, n1.id, { originality: 90, rigor: 90, impact: 90 });
    engine.submitJuryScore(JUROR_A, n2.id, { originality: 90, rigor: 90, impact: 90 });

    const winners = engine.deriveWinners(SUPER_ADMIN, catEng.id, 1);
    expect(winners).toHaveLength(1);
    expect(winners[0].id).toBe(n1.id);
    expect(winners[0].status).toBe('winner');

    // Public transparency data exposes criteria, named jury, counts, winners — NO private emails
    const transparency = engine.getPublicTransparency('evt-2026');
    const engSummary = transparency.find((t) => t.categoryId === catEng.id)!;
    expect(engSummary.paymentRequired).toBe(false);
    expect(engSummary.namedJury).toEqual([{ fullName: 'Prof. S. Kulkarni', affiliation: 'IIT Bombay' }]);
    expect(engSummary.nomineeCount).toBe(2);
    expect(engSummary.winnerCount).toBe(1);
    expect(JSON.stringify(engSummary)).not.toContain('ananya@uni.edu');
    expect(auditStore.query({ action: 'nomination_winner_derived' })).toHaveLength(1);
  });
});
