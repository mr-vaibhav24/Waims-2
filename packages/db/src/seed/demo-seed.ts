import { defaultEditorProfileStore } from '../editor-profiles/store';
import { defaultEditorialDeskEngine } from '../editorial-desk/engine';
import { defaultAcceptanceCertificateStore } from '../acceptance-certificate/engine';
import {
  defaultPublicEventStore,
  defaultConsultationBookingStore,
} from '../scheduling-store';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';
import { defaultPageDataService } from '../page-data/page-data-service';
import { defaultAnalyticsEngine } from '../analytics';
import type { AnalyticsEventType } from '@waims/types';
import { defaultPublishingAgreementStore } from '../publishing-agreement/engine';
import { defaultCoverStudioStore } from '../cover-studio/store';

export interface DemoSeedResult {
  success: boolean;
  timestamp: string;
  counts: {
    editors: number;
    seniorEditors: number;
    juniorEditors: number;
    deskTicketsByColumn: Record<string, number>;
    certificates: { active: number; revoked: number };
    events: number;
    eventCategories: number;
    consultationBookings: number;
    publishedBooks: { free: number; paid: number };
    manuscripts: number;
    publishingAgreements: number;
  };
  details: {
    seniorEditorId: string;
    juniorEditorIds: string[];
    ticketIds: Record<string, string>;
    activeCertRegNo: string;
    revokedCertRegNo: string;
    eventSlug: string;
    bookingIds: string[];
    freeBookId: string;
    paidBookId: string;
  };
}

/**
 * Validates whether demo seeding is permitted under current environment configuration.
 * Strictly forbids running in production unless explicit --force-demo flag is set,
 * and permanently forbids running in CI production deployment pipelines.
 */
export function isDemoSeedAllowed(env: Record<string, string | undefined> = process.env): boolean {
  const isProd = env.NODE_ENV === 'production' || env.WAIMS_ENVIRONMENT === 'production';
  const isCI = Boolean(env.CI || env.GITHUB_ACTIONS || env.GITLAB_CI || env.CIRCLECI);
  const forceFlag = env.WAIMS_FORCE_DEMO === '1' || process.argv.includes('--force-demo');

  // Hard safety rule: Never in CI production deploys
  if (isCI && isProd) {
    return false;
  }

  // Refuse production unless explicitly forced
  if (isProd && !forceFlag) {
    return false;
  }

  return true;
}

/**
 * Creates rich demo data through the live Lane B stores:
 * - 2 Junior Editors + 1 Senior Editor
 * - Desk tickets in EVERY column (new, junior_review, senior_review, changes_requested, approved, rejected)
 * - Submissions & agreements
 * - One valid certificate & one revoked certificate
 * - One public event with categories
 * - 3 consultation bookings
 * - One free & one paid published book with chapters and downloads enabled
 * - All titles prefixed with "DEMO ·"
 */
export async function seedDemoDataThroughStores(
  env: Record<string, string | undefined> = process.env
): Promise<DemoSeedResult> {
  if (!isDemoSeedAllowed(env)) {
    throw new Error(
      'Demo data seeding refused: environment is production without --force-demo flag (or CI deployment).'
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();

  const freeBookId = '00000000-0000-4000-8000-000000000701';
  const paidBookId = '00000000-0000-4000-8000-000000000702';

  // 1. Editors: 1 Senior + 2 Junior
  const seniorEditorId = '00000000-0000-4000-8000-000000000801';
  const juniorEditorId1 = '00000000-0000-4000-8000-000000000802';
  const juniorEditorId2 = '00000000-0000-4000-8000-000000000803';

  await defaultEditorProfileStore.upsertProfile(
    {
      userId: seniorEditorId,
      displayName: 'DEMO · Dr. Aditi Sharma (Senior Editor)',
      email: 'demo.senior.editor@example.test',
      tier: 'senior',
      languages: ['en', 'hi', 'bilingual'],
      streams: ['Science', 'Technology', 'Literature'],
      weeklyCapacityPoints: 40,
      status: 'available',
    },
    'system-demo-seed'
  );

  await defaultEditorProfileStore.upsertProfile(
    {
      userId: juniorEditorId1,
      displayName: 'DEMO · Rajesh Verma (Junior Editor)',
      email: 'demo.junior.editor1@example.test',
      tier: 'junior',
      languages: ['en', 'hi'],
      streams: ['Science', 'Humanities'],
      weeklyCapacityPoints: 25,
      status: 'available',
    },
    'system-demo-seed'
  );

  await defaultEditorProfileStore.upsertProfile(
    {
      userId: juniorEditorId2,
      displayName: 'DEMO · Priya Nair (Junior Editor)',
      email: 'demo.junior.editor2@example.test',
      tier: 'junior',
      languages: ['en'],
      streams: ['Literature', 'Social Sciences'],
      weeklyCapacityPoints: 25,
      status: 'available',
    },
    'system-demo-seed'
  );

  // 2. Desk Tickets in EVERY column: new, junior_review, senior_review, changes_requested, approved, rejected
  const authorMeenakshi = {
    id: '00000000-0000-4000-8000-000000000902',
    name: 'DEMO · Dr. Meenakshi Kulkarni',
  };
  const authorIyer = {
    id: '00000000-0000-4000-8000-000000000903',
    name: 'DEMO · Prof. Harishankar Iyer',
  };

  // Helper to ensure route rules exist
  await defaultEditorialDeskEngine.upsertRoutingRule(
    {
      workType: 'book',
      stages: ['junior_review', 'senior_review'],
      weightPoints: 5,
      slaWorkingDaysByStage: {
        junior_review: 5,
        senior_review: 3,
      },
    },
    seniorEditorId
  );
  await defaultEditorialDeskEngine.upsertRoutingRule(
    {
      workType: 'research_paper',
      stages: ['senior_review'],
      weightPoints: 6,
      slaWorkingDaysByStage: {
        junior_review: 5,
        senior_review: 4,
      },
    },
    seniorEditorId
  );

  const ticketIds: Record<string, string> = {};

  // Ticket 1: Column 'junior_review'
  const ticketJunior = await defaultEditorialDeskEngine.createTicket(
    {
      submissionId: 'demo-sub-junior-01',
      publicationId: 'demo-pub-junior-01',
      title: 'DEMO · Modern Devanagari Typography & Computational Linguistics',
      workType: 'book',
      language: 'hi',
      stream: 'Science',
    },
    authorMeenakshi,
    now
  );
  ticketIds.junior_review = ticketJunior.id;

  // Ticket 2: Column 'senior_review'
  const ticketSenior = await defaultEditorialDeskEngine.createTicket(
    {
      submissionId: 'demo-sub-senior-02',
      publicationId: 'demo-pub-senior-02',
      title: 'DEMO · Advanced Renewable Energy Systems in South Asia',
      workType: 'research_paper',
      language: 'en',
      stream: 'Science',
    },
    authorIyer,
    now
  );
  ticketIds.senior_review = ticketSenior.id;

  // Ticket 3: Column 'changes_requested'
  const ticketChanges = await defaultEditorialDeskEngine.createTicket(
    {
      submissionId: 'demo-sub-changes-03',
      publicationId: 'demo-pub-changes-03',
      title: 'DEMO · Regional Climate Trends and Water Resource Management',
      workType: 'book',
      language: 'en',
      stream: 'Science',
    },
    authorMeenakshi,
    now
  );
  await defaultEditorialDeskEngine.recordDecision(
    ticketChanges.id,
    {
      decision: 'request_changes',
      note: 'Please revise Chapter 3 methodology and expand citations.',
    },
    { id: '00000000-0000-4000-8000-000000000909', role: 'super_admin' }
  );
  ticketIds.changes_requested = ticketChanges.id;

  // Ticket 4: Column 'approved'
  const ticketApproved = await defaultEditorialDeskEngine.createTicket(
    {
      submissionId: 'demo-sub-approved-04',
      publicationId: paidBookId,
      title: 'DEMO · Classical Indian Philosophy: A Contemporary Perspective',
      workType: 'research_paper',
      language: 'en',
      stream: 'Literature',
    },
    authorIyer,
    now
  );
  await defaultEditorialDeskEngine.recordDecision(
    ticketApproved.id,
    {
      decision: 'approve',
      note: 'Exemplary scholarship. Approved for final publication packaging.',
    },
    { id: '00000000-0000-4000-8000-000000000909', role: 'super_admin' }
  );
  ticketIds.approved = ticketApproved.id;

  // Ticket 5: Column 'rejected'
  const ticketRejected = await defaultEditorialDeskEngine.createTicket(
    {
      submissionId: 'demo-sub-rejected-05',
      publicationId: 'demo-pub-rejected-05',
      title: 'DEMO · Unverified Pseudoscience Manuscript Draft',
      workType: 'book',
      language: 'en',
      stream: 'Science',
    },
    authorMeenakshi,
    now
  );
  await defaultEditorialDeskEngine.recordDecision(
    ticketRejected.id,
    {
      decision: 'reject',
      note: 'Fails empirical standards and peer-review integrity guidelines.',
    },
    { id: '00000000-0000-4000-8000-000000000909', role: 'super_admin' }
  );
  ticketIds.rejected = ticketRejected.id;

  // Ticket 6: Column 'new' (unassigned / newly received ticket)
  // Registering a ticket with a language no current editor has available points for
  const ticketNew = await defaultEditorialDeskEngine.createTicket(
    {
      submissionId: 'demo-sub-new-06',
      publicationId: 'demo-pub-new-06',
      title: 'DEMO · Quantum Computing Foundations & Hybrid Qubit Systems',
      workType: 'book',
      language: 'fr', // unassigned language
      stream: 'Technology',
    },
    authorMeenakshi,
    now
  );
  ticketIds.new = ticketNew.id;

  // 3. Submissions & Agreements
  defaultPublishingAgreementStore.registerSubmissionContext({
    submissionId: 'demo-sub-approved-04',
    publicationId: paidBookId,
    title: 'DEMO · Classical Indian Philosophy: A Contemporary Perspective',
    authorId: authorIyer.id,
    approved: true,
  });

  defaultPublishingAgreementStore.registerSubmissionContext({
    submissionId: 'demo-sub-free-01',
    publicationId: freeBookId,
    title: 'DEMO · Open Access Scholarly Research Guide',
    authorId: authorMeenakshi.id,
    approved: true,
  });

  // 4. Certificates: One Active + One Revoked
  const activeCert = await defaultAcceptanceCertificateStore.issueOnApproval(
    {
      submissionId: 'demo-sub-approved-04',
      publicationId: paidBookId,
      title: 'DEMO · Classical Indian Philosophy: A Contemporary Perspective',
      workType: 'book',
      authors: [
        {
          name: authorIyer.name,
          email: 'inst.admin@example.test',
          userId: authorIyer.id,
        },
      ],
      approvingRole: 'senior_editor',
      peerReviewed: true,
      isbn: '978-93-90002-02-2',
      doi: '10.5555/demo.phil.2026',
    },
    { id: seniorEditorId, role: 'senior_editor' }
  );

  const revokedSubmissionId = 'demo-sub-revoked-07';
  const certToRevoke = await defaultAcceptanceCertificateStore.issueOnApproval(
    {
      submissionId: revokedSubmissionId,
      publicationId: '00000000-0000-4000-8000-000000000799',
      title: 'DEMO · Revoked Historical Research Paper',
      workType: 'book',
      authors: [
        {
          name: 'DEMO · Plagiarized Author',
          email: 'plagiarism@example.test',
          userId: 'demo-author-plagiarist',
        },
      ],
      approvingRole: 'senior_editor',
      peerReviewed: false,
    },
    { id: seniorEditorId, role: 'senior_editor' }
  );

  const revokedCert = await defaultAcceptanceCertificateStore.revoke(
    certToRevoke.registrationNumber,
    { reason: 'Plagiarism detected during post-acceptance audit verification' },
    { id: '00000000-0000-4000-8000-000000000909', role: 'super_admin' }
  );

  // 5. One Public Event with Categories
  const eventSlug = 'demo-waims-annual-conclave-2026';
  const eventStarts = new Date(Date.now() + 30 * 86_400_000).toISOString(); // 30 days ahead
  const eventEnds = new Date(Date.now() + 32 * 86_400_000).toISOString();   // 32 days ahead

  const existingEvent = defaultPublicEventStore.getBySlug(eventSlug, true);
  if (!existingEvent) {
    defaultPublicEventStore.create(
      {
        slug: eventSlug,
        title: 'DEMO · WAIMS Annual Publishing & Literature Conclave 2026',
        summary: 'National symposium on scholarly publishing, open access, and AI-assisted editorial workflows.',
        description: 'Comprehensive 2-day hybrid conclave bringing together authors, researchers, and institutions.',
        format: 'hybrid',
        status: 'published',
        startsAt: eventStarts,
        endsAt: eventEnds,
        timezone: 'Asia/Kolkata',
        locationName: 'WAIMS Convention Centre, New Delhi & Virtual',
        locationUrl: 'https://maps.google.com/?q=New+Delhi',
        registrationUrl: 'https://waims.org/events/demo-waims-annual-conclave-2026/register',
        organizerName: 'WAIMS Editorial Board',
      },
      seniorEditorId
    );
    defaultPublicEventStore.publishBySlug(eventSlug);

    defaultPublicEventStore.addCategory(eventSlug, {
      name: 'DEMO · Academic Publishing Keynote',
      description: 'Keynote sessions on modern scholarly monographs',
    });
    defaultPublicEventStore.addCategory(eventSlug, {
      name: 'DEMO · AI & Digital Humanities Panel',
      description: 'Panel discussions on LLM translation and Indic NLP',
    });
    defaultPublicEventStore.addCategory(eventSlug, {
      name: 'DEMO · Young Authors Workshop',
      description: 'Hands-on manuscript preparation and peer-review clinic',
    });
  }

  // 6. 3 Consultation Bookings
  const bookingIds: string[] = [];
  const hostId = 'waims-editorial-desk';

  const existingBookings = defaultConsultationBookingStore.listForUser(hostId, true);
  if (existingBookings.length >= 3) {
    for (const b of existingBookings.slice(0, 3)) {
      bookingIds.push(b.id);
    }
  } else {
    // Booking 1: 3 days ahead at 10:00 UTC
    const slot1Start = new Date(Date.now() + 3 * 86_400_000);
    slot1Start.setUTCHours(10, 0, 0, 0);
    const slot1End = new Date(slot1Start.getTime() + 30 * 60_000);

    const booking1 = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        startUtc: slot1Start.toISOString(),
        endUtc: slot1End.toISOString(),
        type: 'editorial_consultation',
        guestTimezone: 'Asia/Kolkata',
        notes: 'DEMO · Manuscript review and chapter structure consultation',
      },
      {
        id: 'demo-guest-1',
        name: 'DEMO · Dr. S. Ramanujan',
        email: 'ramanujan@example.test',
      }
    );
    bookingIds.push(booking1.id);

    // Booking 2: 4 days ahead at 11:00 UTC
    const slot2Start = new Date(Date.now() + 4 * 86_400_000);
    slot2Start.setUTCHours(11, 0, 0, 0);
    const slot2End = new Date(slot2Start.getTime() + 30 * 60_000);

    const booking2 = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        startUtc: slot2Start.toISOString(),
        endUtc: slot2End.toISOString(),
        type: 'publishing_consultation',
        guestTimezone: 'Asia/Kolkata',
        notes: 'DEMO · Discussion on open-access monograph publishing options',
      },
      {
        id: 'demo-guest-2',
        name: 'DEMO · Prof. Anita Desai',
        email: 'anita.desai@example.test',
      }
    );
    bookingIds.push(booking2.id);

    // Booking 3: 5 days ahead at 14:00 UTC
    const slot3Start = new Date(Date.now() + 5 * 86_400_000);
    slot3Start.setUTCHours(14, 0, 0, 0);
    const slot3End = new Date(slot3Start.getTime() + 30 * 60_000);

    const booking3 = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        startUtc: slot3Start.toISOString(),
        endUtc: slot3End.toISOString(),
        type: 'broadcast_prep',
        guestTimezone: 'Asia/Kolkata',
        notes: 'DEMO · Qrate assessment metrics and index scoring walkthrough',
      },
      {
        id: 'demo-guest-3',
        name: 'DEMO · Vikram Seth',
        email: 'vikram.seth@example.test',
      }
    );
    bookingIds.push(booking3.id);
  }

  // 7. One Free & One Paid Published Book (with chapters, downloads on)
  defaultDownloadsPrintStore.registerPublishedBook({
    id: freeBookId,
    slug: 'demo-open-access-research-guide',
    ownerId: authorMeenakshi.id,
    title: 'DEMO · Open Access Scholarly Research Guide',
    authorName: authorMeenakshi.name,
    isbn: '978-93-90001-01-1',
    isPaid: false,
    allowDownload: true,
    chapters: [
      {
        id: 'demo-ch-free-01',
        title: 'DEMO · Introduction to Open Science',
        order: 1,
        contentHtml: '<p>Scholarly research belongs to the public domain and accelerates human knowledge.</p>',
      },
      {
        id: 'demo-ch-free-02',
        title: 'DEMO · Peer Review Methodologies',
        order: 2,
        contentHtml: '<p>Rigorous blind peer review ensures credibility, reproducibility, and ethical rigor.</p>',
      },
      {
        id: 'demo-ch-free-03',
        title: 'DEMO · Archival Preservation & DOIs',
        order: 3,
        contentHtml: '<p>Permanent digital identifiers protect scholarship against digital decay.</p>',
      },
    ],
  });

  defaultDownloadsPrintStore.registerPublishedBook({
    id: paidBookId,
    slug: 'demo-classical-indian-philosophy',
    ownerId: authorIyer.id,
    title: 'DEMO · Classical Indian Philosophy: A Contemporary Perspective',
    authorName: authorIyer.name,
    isbn: '978-93-90002-02-2',
    isPaid: true,
    allowDownload: true,
    buyerOrdersByUserId: {
      '00000000-0000-4000-8000-000000000901': 'order_demo_reader_01',
    },
    chapters: [
      {
        id: 'demo-ch-paid-01',
        title: 'DEMO · Epistemological Foundations of Nyaya',
        order: 1,
        contentHtml: '<p>Direct perception (pratyaksha) and inference (anumana) establish valid knowledge.</p>',
      },
      {
        id: 'demo-ch-paid-02',
        title: 'DEMO · Category Theory in Vaisheshika',
        order: 2,
        contentHtml: '<p>The six positive ontological categories: Dravya, Guna, Karma, Samanya, Vishesha, Samavaya.</p>',
      },
      {
        id: 'demo-ch-paid-03',
        title: 'DEMO · Non-Dual Consciousness in Advaita Vedanta',
        order: 3,
        contentHtml: '<p>Exploring the ontological unity of self and cosmos through modern analytical rigor.</p>',
      },
    ],
  });

  // 7b. Put both demo books in the public catalogue too (same registration the real publish step does),
  // so the catalogue, book page and reader have data after seeding.
  const seededAt = new Date().toISOString();
  for (const [bookId, slug, author] of [
    [freeBookId, 'demo-open-access-research-guide', authorMeenakshi],
    [paidBookId, 'demo-classical-indian-philosophy', authorIyer],
  ] as const) {
    const book = defaultDownloadsPrintStore.getBook(bookId);
    if (!book) continue;
    const chapters = book.chapters ?? [];
    defaultPageDataService.registerDynamicPublication({
      book: {
        id: bookId, type: 'book', title: book.title, subtitle: null, hindiTitle: null,
        description: 'DEMO data for local development. Not a real publication.', hindiDescription: null,
        slug, bookType: 'common', theme: null, keywords: [], language: 'en',
        isbn: book.isbn ?? null, doi: null, pageCount: chapters.length, capacityPages: null, currentPages: chapters.length,
        coverUrl: null, status: 'published', authorId: author.id, publishedAt: seededAt, isSample: true,
      },
      author: {
        id: author.id, name: author.name, title: null, phdStream: null, designation: null, institution: null,
        academicSummary: null, photoUrl: null, orcidId: null, googleScholarId: null, websiteUrl: null, joinedAt: seededAt, isSample: true,
      },
      chapters: chapters.map((ch, i) => ({
        id: ch.id, bookId, authorId: author.id, chapterNumber: i + 1, title: ch.title, abstract: null,
        pageCount: 1, wordCount: 0, status: 'published',
      })),
    });
  }

  // 7c. A demo book owned by the local "Dev Preview" author, with a few consented reader events, so the
  // studio's own screens (analytics, downloads) have something to show in dev. Dev-only, labelled DEMO.
  const devBookId = '00000000-0000-4000-8000-000000000a01';
  defaultDownloadsPrintStore.registerPublishedBook({
    id: devBookId, slug: 'demo-dev-preview-notebook', ownerId: 'dev-author',
    title: 'DEMO · Dev Preview Notebook', authorName: 'Dev Preview', isbn: null,
    isPaid: false, allowDownload: true,
    chapters: [
      { id: 'demo-ch-dev-01', title: 'DEMO · First Notes', order: 1, contentHtml: '<p>Sample chapter for local development.</p>' },
      { id: 'demo-ch-dev-02', title: 'DEMO · Second Notes', order: 2, contentHtml: '<p>Another sample chapter for local development.</p>' },
    ],
  });
  const demoEvents: Array<[AnalyticsEventType, number, number?]> = [
    ['page_view', 42], ['read_started', 17], ['read_completed', 6], ['listen_minutes', 5, 7], ['download', 3], ['share', 2],
  ];
  for (const [eventType, count, minutes] of demoEvents) {
    for (let i = 0; i < count; i++) {
      defaultAnalyticsEngine.ingestEvent({ eventType, bookId: devBookId, hasConsent: true, ...(minutes ? { listenMinutes: minutes } : {}) }, { userAgent: 'Mozilla/5.0 (WAIMS demo seed)' });
    }
  }

  // 8. Sample Cover Studio Design
  defaultCoverStudioStore.createDesign(
    paidBookId,
    {
      name: 'DEMO · Minimalist Charcoal Wrap Design',
      templateId: 'minimal',
      trimWidthMm: 152.4,
      trimHeightMm: 228.6,
      pageCount: 220,
      paperStock: 'cream_80gsm',
      bindingType: 'paperback',
      activate: true,
    },
    { id: authorIyer.id, role: 'author' }
  );

  // Compute final counts
  const allEditors = defaultEditorProfileStore.listEditors();
  const seniorCount = defaultEditorProfileStore.countSeniorEditors();
  const juniorCount = allEditors.filter((e) => e.tier === 'junior').length;

  const board = defaultEditorialDeskEngine.getBoard();
  const deskTicketsByColumn: Record<string, number> = {};
  for (const [col, colTickets] of Object.entries(board)) {
    deskTicketsByColumn[col] = colTickets.length;
  }

  const certSummary = defaultAcceptanceCertificateStore.listForAuthor({
    id: '00000000-0000-4000-8000-000000000909',
    role: 'super_admin',
  });
  const activeCerts = certSummary.filter((c) => c.status === 'active').length;
  const revokedCerts = certSummary.filter((c) => c.status === 'revoked').length;

  return {
    success: true,
    timestamp: nowIso,
    counts: {
      editors: allEditors.length,
      seniorEditors: seniorCount,
      juniorEditors: juniorCount,
      deskTicketsByColumn,
      certificates: { active: activeCerts, revoked: revokedCerts },
      events: defaultPublicEventStore.listAllForStaff().length,
      eventCategories: defaultPublicEventStore.listCategories(eventSlug, true)?.length ?? 0,
      consultationBookings: bookingIds.length,
      publishedBooks: { free: 1, paid: 1 },
      manuscripts: 2,
      publishingAgreements: 2,
    },
    details: {
      seniorEditorId,
      juniorEditorIds: [juniorEditorId1, juniorEditorId2],
      ticketIds,
      activeCertRegNo: activeCert.registrationNumber,
      revokedCertRegNo: revokedCert.registrationNumber,
      eventSlug,
      bookingIds,
      freeBookId,
      paidBookId,
    },
  };
}
