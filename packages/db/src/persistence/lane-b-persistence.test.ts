import { describe, it, expect } from 'vitest';
import type {
  ReviewTicketRecord,
  EditSuggestionRecord,
  TicketTrailEntry,
  ManuscriptUploadRecord,
  PublishingAgreementVersion,
  AgreementAcceptanceRecord,
  PublishingOrderRecord,
  AcceptanceCertificateRecord,
  CoverDesignRecord,
  CoverAssetRecord,
  BookingRecord,
  PublicEventRecord,
} from '@waims/types';
import type { TicketAccessContext } from '../edit-log/store';
import type { BookDownloadCatalogEntry } from '../downloads-print/engine';
import {
  EditorialDeskPgRepository,
  EditLogPgRepository,
  ManuscriptUploadPgRepository,
  PublishingAgreementPgRepository,
  AcceptanceCertificatePgRepository,
  CoverStudioPgRepository,
  DownloadsPrintPgRepository,
  SchedulingPgRepository,
  InMemoryEditorialDeskDriver,
  InMemoryEditLogDriver,
  InMemoryManuscriptUploadDriver,
  InMemoryPublishingAgreementDriver,
  InMemoryAcceptanceCertificateDriver,
  InMemoryCoverStudioDriver,
  InMemoryDownloadsPrintDriver,
  InMemorySchedulingDriver,
} from './index';

describe('Lane B Postgres Persistence Round-Trip Tests (S1 / R12)', () => {
  it('1. EditorialDesk: saves ticket, creates new repository instance, loads deep-equal record', async () => {
    const driver = new InMemoryEditorialDeskDriver();
    const repo1 = new EditorialDeskPgRepository(driver);

    const ticket: ReviewTicketRecord = {
      id: 'ticket-desk-001',
      ticketNumber: 'ED-2026-000001',
      submissionId: 'sub-001',
      publicationId: 'pub-001',
      title: 'Quantum Computing and Vedic Mathematics',
      workType: 'book',
      language: 'en',
      stream: 'Computer Science',
      authorId: 'author-user-01',
      authorName: 'Dr. Arya Sharma',
      authorInstitutionId: 'inst-iit-delhi',
      clientId: null,
      weightPoints: 6,
      column: 'junior_review',
      stages: ['junior_review', 'senior_review'],
      currentStageIndex: 0,
      currentStage: 'junior_review',
      assignedEditorId: 'editor-junior-01',
      assignedEditorName: 'Priya Editor',
      dueAt: '2026-11-25T12:00:00.000Z',
      stageStartedAt: '2026-11-19T10:00:00.000Z',
      slaWarningSentAt: null,
      slaOverdueAt: null,
      slaAutoMoveBlockedByAdmin: false,
      history: [
        {
          id: 'hist-001',
          timestamp: '2026-11-19T10:00:00.000Z',
          action: 'created',
          actorId: 'author-user-01',
        },
        {
          id: 'hist-002',
          timestamp: '2026-11-19T10:05:00.000Z',
          action: 'auto_assigned',
          actorId: 'system',
          toEditorId: 'editor-junior-01',
        },
      ],
      createdAt: '2026-11-19T10:00:00.000Z',
      updatedAt: '2026-11-19T10:05:00.000Z',
    };

    await repo1.save(ticket);

    const repo2 = new EditorialDeskPgRepository(driver);
    const loaded = await repo2.get(ticket.id);

    expect(loaded).toBeDefined();
    expect(loaded).toEqual(ticket);

    const all = await repo2.list();
    expect(all).toHaveLength(1);
    expect(all[0]).toEqual(ticket);
  });

  it('2. EditLog: saves suggestions, audit trail, and context; new instance loads deep-equal records', async () => {
    const driver = new InMemoryEditLogDriver();
    const repo1 = new EditLogPgRepository(driver);

    const suggestion: EditSuggestionRecord = {
      id: 'sugg-001',
      ticketId: 'ticket-desk-001',
      documentId: 'doc-001',
      suggestedBy: 'editor-junior-01',
      suggestedByName: 'Priya Editor',
      stage: 'junior_review',
      kind: 'replace',
      rangeStart: 120,
      rangeEnd: 145,
      originalText: 'in this following section',
      suggestedHtml: '<span>herein</span>',
      suggestedText: 'herein',
      reason: 'Conciseness improvement',
      status: 'pending',
      decidedBy: null,
      decidedAt: null,
      decisionNote: null,
      resultingVersion: null,
      createdAt: '2026-11-19T11:00:00.000Z',
      updatedAt: '2026-11-19T11:00:00.000Z',
    };

    const trail: TicketTrailEntry = {
      id: 'trail-001',
      ticketId: 'ticket-desk-001',
      type: 'suggestion',
      actorId: 'editor-junior-01',
      actorName: 'Priya Editor',
      actorRole: 'junior_editor',
      stage: 'junior_review',
      bodyHtml: '<p>Suggested replacing verbose phrasing.</p>',
      bodyText: 'Suggested replacing verbose phrasing.',
      suggestionId: 'sugg-001',
      createdAt: '2026-11-19T11:00:00.000Z',
    };

    const ctx: TicketAccessContext = {
      ticketId: 'ticket-desk-001',
      documentId: 'doc-001',
      authorId: 'author-user-01',
      assignedEditorIds: ['editor-junior-01', 'editor-senior-01'],
    };

    await repo1.saveSuggestion(suggestion);
    await repo1.saveTrailEntry(trail);
    await repo1.saveContext(ctx);

    const repo2 = new EditLogPgRepository(driver);
    const loadedSugg = await repo2.getSuggestion(suggestion.id);
    const loadedTrail = await repo2.listTrailByTicket('ticket-desk-001');
    const loadedCtx = await repo2.getContext('ticket-desk-001');

    expect(loadedSugg).toEqual(suggestion);
    expect(loadedTrail).toContainEqual(trail);
    expect(loadedCtx).toEqual(ctx);
  });

  it('3. ManuscriptUpload: saves uploaded manuscript with OCR and declarations; new instance loads deep-equal', async () => {
    const driver = new InMemoryManuscriptUploadDriver();
    const repo1 = new ManuscriptUploadPgRepository(driver);

    const manuscript: ManuscriptUploadRecord = {
      id: 'ms-upload-001',
      ownerId: 'author-user-01',
      bookId: 'book-001',
      title: 'Vedic Computation Framework',
      originalFilename: 'manuscript_draft.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 1048576,
      language: 'mixed',
      status: 'converted',
      ocrApplied: false,
      chapters: [
        {
          id: 'chap-1',
          title: 'Introduction',
          html: '<p>Chapter 1 text</p>',
          plainText: 'Chapter 1 text',
          wordCount: 1500,
          order: 1,
        },
      ],
      detectedIsbns: [
        {
          raw: '978-81-900000-0-0',
          normalized: '9788190000000',
          format: 'ISBN-13',
          validChecksum: true,
          contextSnippet: 'Previous work ISBN: 978-81-900000-0-0',
        },
      ],
      hasAlreadyPublishedFlag: false,
      declaration: {
        declaredBy: 'author-user-01',
        declaredByName: 'Dr. Arya Sharma',
        declarationVersion: '2026-11-21-v1',
        declarationText: 'Original unpublished work declaration',
        acceptedAt: '2026-11-19T09:00:00.000Z',
        ipAddress: '127.0.0.1',
      },
      similarityCheck: {
        status: 'completed',
        overallScorePct: 98.4,
        wordCount: 1500,
        checkedAt: '2026-11-19T09:05:00.000Z',
      },
      createdAt: '2026-11-19T09:00:00.000Z',
      updatedAt: '2026-11-19T09:05:00.000Z',
    };

    await repo1.save(manuscript);

    const repo2 = new ManuscriptUploadPgRepository(driver);
    const loaded = await repo2.get(manuscript.id);

    expect(loaded).toEqual(manuscript);

    const list = await repo2.listByOwner('author-user-01');
    expect(list).toHaveLength(1);
    expect(list[0]).toEqual(manuscript);
  });

  it('4. PublishingAgreement: saves version, acceptance audit, and publishing order; new instance loads deep-equal', async () => {
    const driver = new InMemoryPublishingAgreementDriver();
    const repo1 = new PublishingAgreementPgRepository(driver);

    const version: PublishingAgreementVersion = {
      version: 'v1.0.0-draft',
      title: 'WAIMS Author Publishing Agreement',
      plainSummary: ['Author keeps copyright', 'WAIMS gets non-exclusive right to distribute'],
      bodyMarkdown: '# Agreement\n\nFull terms and conditions...',
      sha256Checksum: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      legalStatus: 'placeholder_not_for_production',
      isNotForProduction: true,
      effectiveFrom: '2026-11-19T00:00:00.000Z',
      updatedBy: 'admin-legal',
    };

    const acceptance: AgreementAcceptanceRecord = {
      id: 'acc-001',
      userId: 'author-user-01',
      userName: 'Dr. Arya Sharma',
      submissionId: 'sub-001',
      publicationId: 'pub-001',
      agreementVersion: 'v1.0.0-draft',
      agreementChecksum: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      acceptedAt: '2026-11-19T12:00:00.000Z',
      ipAddress: '192.168.1.1',
      userAgent: 'Mozilla/5.0 WAIMS Test Suite',
    };

    const order: PublishingOrderRecord = {
      id: 'pub-order-001',
      submissionId: 'sub-001',
      publicationId: 'pub-001',
      authorId: 'author-user-01',
      planId: 'plan-academic-pro',
      planName: 'Academic Pro Tier',
      baseAmountInr: 10000,
      gstAmountInr: 1800,
      totalAmountInr: 11800,
      agreementAcceptanceId: 'acc-001',
      agreementVersion: 'v1.0.0-draft',
      paymentReference: 'pay_ref_test_123',
      status: 'paid_ready_to_publish',
      isbnStatus: 'requested',
      isbn: null,
      isPubliclyVisible: true,
      paidAt: '2026-11-19T12:05:00.000Z',
      publishedAt: null,
      breachCancellation: null,
    };

    await repo1.saveVersion(version);
    await repo1.saveAcceptance(acceptance);
    await repo1.saveOrder(order);

    const repo2 = new PublishingAgreementPgRepository(driver);
    const loadedVer = await repo2.getVersion(version.version);
    const loadedAcc = await repo2.getAcceptance('sub-001');
    const loadedOrder = await repo2.getOrderBySubmission('sub-001');

    expect(loadedVer).toEqual(version);
    expect(loadedAcc).toEqual(acceptance);
    expect(loadedOrder).toEqual(order);
  });

  it('5. AcceptanceCertificate: saves active certificate, checks verification data; new instance loads deep-equal', async () => {
    const driver = new InMemoryAcceptanceCertificateDriver();
    const repo1 = new AcceptanceCertificatePgRepository(driver);

    const certificate: AcceptanceCertificateRecord = {
      id: 'cert-001',
      registrationNumber: 'WAIMS-AC-2026-000001',
      submissionId: 'sub-001',
      publicationId: 'pub-001',
      title: 'Quantum Computing and Vedic Mathematics',
      workType: 'book',
      authors: [{ userId: 'author-user-01', name: 'Dr. Arya Sharma', email: 'arya@example.com' }],
      approvingRole: 'Senior Editor, WAIMS',
      peerReviewed: true,
      isbn: '978-81-900000-0-0',
      doi: null,
      acceptedAt: '2026-11-19T12:00:00.000Z',
      verifyUrl: 'https://waims.org/verify/acceptance/WAIMS-AC-2026-000001',
      qrPayload: 'https://waims.org/verify/acceptance/WAIMS-AC-2026-000001',
      badgeCredentialId: null,
      status: 'active',
      revokedAt: null,
      revokedBy: null,
      revocationReason: null,
      issuedBy: 'editor-senior-01',
      issuedAt: '2026-11-19T12:00:00.000Z',
    };

    await repo1.save(certificate);

    const repo2 = new AcceptanceCertificatePgRepository(driver);
    const loaded = await repo2.getByRegNo('WAIMS-AC-2026-000001');
    const loadedSub = await repo2.getBySubmission('sub-001');

    expect(loaded).toEqual(certificate);
    expect(loadedSub).toEqual(certificate);
  });

  it('6. CoverStudio: saves cover design and assets; new instance loads deep-equal', async () => {
    const driver = new InMemoryCoverStudioDriver();
    const repo1 = new CoverStudioPgRepository(driver);

    const design: CoverDesignRecord = {
      id: 'cover-design-001',
      bookId: 'book-001',
      ownerId: 'author-user-01',
      name: 'Default Elegant Minimal',
      isActive: true,
      templateId: 'minimal-serif',
      pageCount: 320,
      paperStock: 'white_80gsm',
      bindingType: 'paperback',
      geometry: {
        trimWidthMm: 140,
        trimHeightMm: 216,
        bleedMm: 3,
        spineWidthMm: 16.5,
        fullWrapWidthMm: 302.5,
        fullWrapHeightMm: 222,
        safeMarginMm: 10,
        spineSafeMarginMm: 1.5,
      },
      focalPoint: { x: 0.5, y: 0.5 },
      layers: [
        {
          id: 'layer-title',
          kind: 'title',
          surface: 'front',
          xMm: 20,
          yMm: 40,
          text: 'Quantum Computing and Vedic Mathematics',
          zoom: 1,
          rotationDeg: 0,
          brightness: 1,
          contrast: 1,
        },
      ],
      dpiReport: {
        minRequiredDpi: 300,
        passed: true,
        warnings: [],
        images: [],
      },
      createdAt: '2026-11-19T13:00:00.000Z',
      updatedAt: '2026-11-19T13:00:00.000Z',
    };

    const asset: CoverAssetRecord = {
      id: 'asset-001',
      bookId: 'book-001',
      ownerId: 'author-user-01',
      filename: 'front_illustration.png',
      mimeType: 'image/png',
      sizeBytes: 256000,
      widthPx: 2400,
      heightPx: 3600,
      originalWidthPx: 2400,
      originalHeightPx: 3600,
      effectiveDpi: 350,
      meetsPrintDpi: true,
      metadataStripped: true,
      isPublic: true,
      sha256: 'asset_hash_12345',
      signedUrl: '/api/studio/books/book-001/covers/assets/asset-001?sig=test',
      createdAt: '2026-11-19T13:00:00.000Z',
    };

    await repo1.saveDesign(design);
    await repo1.saveAsset(asset);

    const repo2 = new CoverStudioPgRepository(driver);
    const loadedDesign = await repo2.getDesign('book-001');
    const loadedAsset = await repo2.getAsset('asset-001');

    expect(loadedDesign).toEqual(design);
    expect(loadedAsset).toEqual(asset);
  });

  it('7. DownloadsPrint: saves catalog entry with buyers/members; new instance loads deep-equal', async () => {
    const driver = new InMemoryDownloadsPrintDriver();
    const repo1 = new DownloadsPrintPgRepository(driver);

    const catalogEntry: BookDownloadCatalogEntry = {
      bookId: 'book-001',
      slug: 'quantum-computing-vedic-mathematics',
      ownerId: 'author-user-01',
      title: 'Quantum Computing and Vedic Mathematics',
      authorName: 'Dr. Arya Sharma',
      isbn: '978-81-900000-0-0',
      isPaid: true,
      allowDownload: true,
      buyerOrdersByUserId: { 'buyer-user-01': 'order-001' },
      memberUserIds: ['member-user-01'],
      chapters: [
        { id: 'chap-1', title: 'Chapter 1: Sutras', html: '<p>Sutra text</p>', order: 1 },
      ],
      updatedAt: '2026-11-19T14:00:00.000Z',
    };

    await repo1.save(catalogEntry);

    const repo2 = new DownloadsPrintPgRepository(driver);
    const loaded = await repo2.get('book-001');
    const loadedSlug = await repo2.getBySlug('quantum-computing-vedic-mathematics');

    expect(loaded).toEqual(catalogEntry);
    expect(loadedSlug).toEqual(catalogEntry);
  });

  it('8. Scheduling: saves booking, public event, and category; new instance loads deep-equal', async () => {
    const driver = new InMemorySchedulingDriver();
    const repo1 = new SchedulingPgRepository(driver);

    const booking: BookingRecord = {
      id: 'book-sch-001',
      hostId: 'host-staff-01',
      guestId: 'guest-user-01',
      guestEmail: 'guest@example.com',
      guestName: 'Guest Author',
      type: 'editorial_consultation',
      status: 'confirmed',
      startUtc: '2026-11-20T10:00:00.000Z',
      endUtc: '2026-11-20T10:30:00.000Z',
      hostTimezone: 'Asia/Kolkata',
      guestTimezone: 'Asia/Kolkata',
      notes: 'Consultation on chapter structure',
      meetingLink: 'https://meet.google.com/xyz-test',
      meetingProvider: 'google_meet',
      calendarEventId: 'cal-event-123',
      icsContent: 'BEGIN:VCALENDAR...',
      reminders: [
        {
          id: 'rem-24h',
          bookingId: 'book-sch-001',
          offsetHours: 24,
          scheduledForUtc: '2026-11-19T10:00:00.000Z',
          status: 'sent',
          sentAtUtc: '2026-11-19T10:00:00.000Z',
        },
      ],
      cancelReason: null,
      createdAt: '2026-11-19T10:00:00.000Z',
      updatedAt: '2026-11-19T10:00:00.000Z',
    };

    const event: PublicEventRecord = {
      id: 'event-001',
      slug: 'waims-lit-fest-2026',
      title: 'WAIMS Literature Festival 2026',
      summary: 'Annual festival celebrating independent Indian authors',
      description: 'Keynotes, book launches, and Qrate awards ceremony.',
      format: 'hybrid',
      status: 'published',
      startsAt: '2026-12-10T09:00:00.000Z',
      endsAt: '2026-12-12T18:00:00.000Z',
      timezone: 'Asia/Kolkata',
      locationName: 'India Habitat Centre',
      locationUrl: 'https://maps.google.com',
      registrationUrl: 'https://waims.org/events/waims-lit-fest-2026/register',
      organizerName: 'WAIMS Community Foundation',
      categories: [
        {
          id: 'cat-001',
          name: 'Annual Awards',
          slug: 'annual-awards',
          description: 'Prestigious independent literary honours',
          minQrateGrade: 'A',
          maxNominees: 50,
          createdAt: '2026-11-01T00:00:00.000Z',
        },
      ],
      createdBy: 'admin-events',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-15T00:00:00.000Z',
    };

    await repo1.saveBooking(booking);
    await repo1.saveEvent(event);

    const repo2 = new SchedulingPgRepository(driver);
    const loadedBooking = await repo2.getBooking('book-sch-001');
    const loadedEvent = await repo2.getEvent('waims-lit-fest-2026');

    expect(loadedBooking).toEqual(booking);
    expect(loadedEvent).toEqual(event);
  });
});
