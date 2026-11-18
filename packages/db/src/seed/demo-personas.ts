import { randomBytes } from 'node:crypto';
import type { UserRole } from '@waims/types';

export interface DemoPersonaSeed {
  id: string;
  role: UserRole;
  name: string;
  email: `${string}@example.test`;
  title: string;
  designation: string;
  institutionId: string | null;
  institutionName: string;
  phdStream: string | null;
  capabilitiesSummary: string;
  ownedRecordIds: string[];
  isSample: true;
}

export interface SampleSubmissionSeed {
  id: string;
  publicationId: string;
  authorId: string;
  assignedProofreaderId: string;
  assignedAssessorId: string;
  status: 'under_review' | 'accepted';
  title: string;
  submittedAt: string;
  isSample: true;
}

export interface SampleEventSeed {
  id: string;
  slug: string;
  title: string;
  description: string;
  eventDate: string;
  location: string;
  status: 'published';
  organizerId: string;
  isSample: true;
}

export interface SampleNominationSeed {
  id: string;
  eventId: string;
  category: string;
  publicationId: string;
  nomineeAuthorId: string;
  status: 'shortlisted' | 'submitted';
  qrateGrade: 'A+' | 'A';
  isSample: true;
}

export interface SampleReviewBookSeed {
  id: string;
  type: 'book';
  title: string;
  subtitle: string;
  hindiTitle: string;
  description: string;
  hindiDescription: string;
  slug: string;
  bookType: 'individual';
  theme: string;
  keywords: string[];
  language: 'bilingual';
  isbn: null;
  doi: null;
  pageCount: 165;
  capacityPages: 200;
  currentPages: 165;
  coverUrl: null;
  status: 'review';
  authorId: string;
  institutionId: string;
  isSample: true;
  publishedAt: string;
}

export interface DemoDataPack {
  sampleDataActive: true;
  personas: DemoPersonaSeed[];
  reviewBook: SampleReviewBookSeed;
  submissions: SampleSubmissionSeed[];
  events: SampleEventSeed[];
  nominations: SampleNominationSeed[];
}

export const DEMO_INSTITUTION_ID = '00000000-0000-4000-8000-000000000001';
export const DEMO_PUBLISHED_BOOK_ID = '00000000-0000-4000-8000-000000000101';
export const DEMO_OPEN_BOOK_ID = '00000000-0000-4000-8000-000000000107';
export const DEMO_REVIEW_BOOK_ID = '00000000-0000-4000-8000-000000000113';
export const DEMO_EVENT_ID = '00000000-0000-4000-8000-000000000501';

/**
 * Nine fictional Indian academic personas — one per WAIMS RBAC role.
 * Emails strictly use the RFC 6761 reserved domain `@example.test`.
 * Passwords are NEVER stored here; they are randomly generated at seed time into
 * gitignored `apps/web/.demo-accounts.local.json`.
 */
export const DEMO_PERSONAS: ReadonlyArray<DemoPersonaSeed> = [
  {
    id: '00000000-0000-4000-8000-000000000901',
    role: 'reader',
    name: 'Aarav Deshpande [Sample]',
    email: 'reader@example.test',
    title: 'Mr.',
    designation: 'Doctoral Research Scholar',
    institutionId: null,
    institutionName: 'Independent Reader',
    phdStream: 'Environmental Policy',
    capabilitiesSummary: 'Browse public catalog, read preview chapters, purchase memberships, register for public events.',
    ownedRecordIds: [],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000902',
    role: 'author',
    name: 'Dr. Meenakshi Kulkarni [Sample]',
    email: 'author@example.test',
    title: 'Dr.',
    designation: 'Associate Professor of Urban Systems',
    institutionId: DEMO_INSTITUTION_ID,
    institutionName: 'Sample Institute of Applied Sciences [Sample]',
    phdStream: 'Urban & Water Governance',
    capabilitiesSummary: 'Author workspace, book/chapter drafting, submit for editorial review, request broadcasts, generate LinkedIn share cards.',
    ownedRecordIds: [DEMO_PUBLISHED_BOOK_ID, DEMO_OPEN_BOOK_ID, DEMO_REVIEW_BOOK_ID, '00000000-0000-4000-8000-000000000401'],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000903',
    role: 'institution_admin',
    name: 'Prof. Harishankar Iyer [Sample]',
    email: 'inst.admin@example.test',
    title: 'Prof.',
    designation: 'Dean of Research & Publications',
    institutionId: DEMO_INSTITUTION_ID,
    institutionName: 'Sample Institute of Applied Sciences [Sample]',
    phdStream: 'Applied Sciences',
    capabilitiesSummary: 'Manage institution profile, invite faculty members, allocate pooled book quotas, submit Level-3 team books.',
    ownedRecordIds: [DEMO_INSTITUTION_ID, DEMO_OPEN_BOOK_ID],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000904',
    role: 'institution_member',
    name: 'Dr. Niharika Sen [Sample]',
    email: 'inst.member@example.test',
    title: 'Dr.',
    designation: 'Assistant Professor of Energy Policy',
    institutionId: DEMO_INSTITUTION_ID,
    institutionName: 'Sample Institute of Applied Sciences [Sample]',
    phdStream: 'Renewable Energy',
    capabilitiesSummary: 'Write assigned chapters inside institutional team books, collaborate in editor, submit award nominations.',
    ownedRecordIds: [DEMO_INSTITUTION_ID, '00000000-0000-4000-8000-000000000512'],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000905',
    role: 'proofreader',
    name: 'Sushma Chatterjee [Sample]',
    email: 'proofreader@example.test',
    title: 'Ms.',
    designation: 'Senior Academic Proofreader',
    institutionId: null,
    institutionName: 'WAIMS Editorial Board',
    phdStream: 'Academic Copyediting',
    capabilitiesSummary: 'Access assigned review queue (/admin/review), add anchored review comments, approve or request revisions.',
    ownedRecordIds: ['00000000-0000-4000-8000-000000000401'],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000906',
    role: 'qrate_assessor',
    name: 'Prof. Devendra Pratap Singh [Sample]',
    email: 'qrate.assessor@example.test',
    title: 'Prof.',
    designation: 'Lead Qrate Evaluation Assessor',
    institutionId: null,
    institutionName: 'WAIMS Qrate Council',
    phdStream: 'Research Methodology',
    capabilitiesSummary: 'Evaluate 8-dimension Qrate rubric (/admin/review/qrate), confirm official grades, handle Qrate appeals.',
    ownedRecordIds: ['00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000402'],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000907',
    role: 'broadcast_media',
    name: 'Rohan Malhotra [Sample]',
    email: 'broadcast@example.test',
    title: 'Mr.',
    designation: 'Academic Broadcast Producer',
    institutionId: null,
    institutionName: 'WAIMS Media Studio',
    phdStream: null,
    capabilitiesSummary: 'Manage broadcast interview pipeline, generate/edit versioned interview questions, schedule prep calls.',
    ownedRecordIds: [],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000908',
    role: 'admin',
    name: 'Ananya Joshi [Sample]',
    email: 'admin@example.test',
    title: 'Ms.',
    designation: 'WAIMS Operations Administrator',
    institutionId: null,
    institutionName: 'WAIMS Publishing',
    phdStream: null,
    capabilitiesSummary: 'Manage books, editorial queues, Raw to Fine service orders, commerce refunds, and deal pipeline.',
    ownedRecordIds: [DEMO_EVENT_ID],
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000909',
    role: 'super_admin',
    name: 'Vikramaditya Rao [Sample]',
    email: 'super.admin@example.test',
    title: 'Dr.',
    designation: 'Chief Platform Architect',
    institutionId: null,
    institutionName: 'WAIMS Publishing',
    phdStream: 'Information Systems',
    capabilitiesSummary: 'Full platform control: role management, audit logs, events & awards governance, webhooks, API keys, system settings.',
    ownedRecordIds: [DEMO_EVENT_ID, DEMO_INSTITUTION_ID],
    isSample: true
  }
];

export const SAMPLE_REVIEW_BOOK: SampleReviewBookSeed = {
  id: DEMO_REVIEW_BOOK_ID,
  type: 'book',
  title: 'Urban Water Governance in Arid River Basins [Sample]',
  subtitle: 'Municipal Resilience & Participatory Allocation',
  hindiTitle: 'शुष्क नदी घाटियों में शहरी जल शासन [नमूना]',
  description:
    'Sample manuscript currently under editorial review, evaluating watershed governance across Rajasthan and Gujarat municipalities.',
  hindiDescription: 'संपादकीय समीक्षा के अंतर्गत नमूना पांडुलिपि।',
  slug: 'sample-book-13-urban-water-governance',
  bookType: 'individual',
  theme: 'Environmental Studies',
  keywords: ['Water Governance', 'Urban Policy', 'Climate Resilience', 'Sample'],
  language: 'bilingual',
  isbn: null,
  doi: null,
  pageCount: 165,
  capacityPages: 200,
  currentPages: 165,
  coverUrl: null,
  status: 'review',
  authorId: '00000000-0000-4000-8000-000000000902',
  institutionId: DEMO_INSTITUTION_ID,
  isSample: true,
  publishedAt: '2026-09-01T00:00:00Z'
};

export const SAMPLE_SUBMISSIONS: ReadonlyArray<SampleSubmissionSeed> = [
  {
    id: '00000000-0000-4000-8000-000000000401',
    publicationId: DEMO_REVIEW_BOOK_ID,
    authorId: '00000000-0000-4000-8000-000000000902',
    assignedProofreaderId: '00000000-0000-4000-8000-000000000905',
    assignedAssessorId: '00000000-0000-4000-8000-000000000906',
    status: 'under_review',
    title: 'Urban Water Governance in Arid River Basins [Sample]',
    submittedAt: '2026-09-12T09:00:00Z',
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000402',
    publicationId: DEMO_PUBLISHED_BOOK_ID,
    authorId: '00000000-0000-4000-8000-000000000902',
    assignedProofreaderId: '00000000-0000-4000-8000-000000000905',
    assignedAssessorId: '00000000-0000-4000-8000-000000000906',
    status: 'accepted',
    title: 'Published Sample Book with Confirmed Qrate',
    submittedAt: '2026-06-15T10:00:00Z',
    isSample: true
  }
];

export const SAMPLE_EVENTS: ReadonlyArray<SampleEventSeed> = [
  {
    id: DEMO_EVENT_ID,
    slug: 'sample-waims-annual-awards-2026',
    title: 'WAIMS Annual Academic Excellence Awards 2026 [Sample]',
    description:
      'Sample flagship academic publishing awards with free Qrate-gated nominations, named jury review, and open public ticketing.',
    eventDate: '2026-12-18T10:30:00Z',
    location: 'Vigyan Bhawan Auditorium, New Delhi (Sample Venue)',
    status: 'published',
    organizerId: '00000000-0000-4000-8000-000000000909',
    isSample: true
  }
];

export const SAMPLE_NOMINATIONS: ReadonlyArray<SampleNominationSeed> = [
  {
    id: '00000000-0000-4000-8000-000000000511',
    eventId: DEMO_EVENT_ID,
    category: 'Best Peer-Reviewed Monograph',
    publicationId: DEMO_PUBLISHED_BOOK_ID,
    nomineeAuthorId: '00000000-0000-4000-8000-000000000902',
    status: 'shortlisted',
    qrateGrade: 'A+',
    isSample: true
  },
  {
    id: '00000000-0000-4000-8000-000000000512',
    eventId: DEMO_EVENT_ID,
    category: 'Emerging Institutional Research Volume',
    publicationId: DEMO_OPEN_BOOK_ID,
    nomineeAuthorId: '00000000-0000-4000-8000-000000000904',
    status: 'submitted',
    qrateGrade: 'A',
    isSample: true
  }
];

/**
 * Generates a cryptographically random strong password at seed time.
 * Never hardcoded or stored in version control.
 */
export function generateStrongDemoPassword(): string {
  const randomPart = randomBytes(15).toString('base64url');
  return `Wm!9${randomPart}Az`;
}

export function getDemoDataPack(): DemoDataPack {
  return {
    sampleDataActive: true,
    personas: DEMO_PERSONAS.map((p) => ({ ...p, ownedRecordIds: [...p.ownedRecordIds] })),
    reviewBook: { ...SAMPLE_REVIEW_BOOK, keywords: [...SAMPLE_REVIEW_BOOK.keywords] },
    submissions: SAMPLE_SUBMISSIONS.map((s) => ({ ...s })),
    events: SAMPLE_EVENTS.map((e) => ({ ...e })),
    nominations: SAMPLE_NOMINATIONS.map((n) => ({ ...n }))
  };
}
