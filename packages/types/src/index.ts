import { z } from 'zod';
import { UserRoleSchema, type UserRole } from './roles';

export { UserRoleSchema };
export type { UserRole };

export const UserProfileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  role: UserRoleSchema.default('reader'),
  createdAt: z.date().optional()
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const BookStatusSchema = z.enum([
  'draft',
  'pre_launch',
  'accepting_chapters',
  'review',
  'published',
  'archived'
]);
export type BookStatus = z.infer<typeof BookStatusSchema>;

export const BookSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  slug: z.string().min(1),
  isbn: z.string().optional(),
  status: BookStatusSchema.default('draft'),
  capacityPages: z.number().int().positive().default(200),
  theme: z.string().optional(),
  authorId: z.string().uuid()
});
export type Book = z.infer<typeof BookSchema>;

export const WorkerJobRequestSchema = z.object({
  jobId: z.string().uuid(),
  type: z.enum(['qrate_analysis', 'plagiarism_check', 'grammar_check', 'epub_render', 'pdf_render', 'audio_summary']),
  payload: z.record(z.unknown()),
  submittedAt: z.string().datetime().optional()
});
export type WorkerJobRequest = z.infer<typeof WorkerJobRequestSchema>;

export const WorkerJobResponseSchema = z.object({
  jobId: z.string().uuid(),
  status: z.enum(['pending', 'processing', 'completed', 'failed']),
  result: z.record(z.unknown()).optional(),
  error: z.string().optional()
});
export type WorkerJobResponse = z.infer<typeof WorkerJobResponseSchema>;

// Security utilities
export * from './security/validation';
export * from './security/rate-limiter';
export * from './security/sanitizer';
export * from './security/error-handler';

// Telemetry & Alerts
export * from './telemetry/logger';
export * from './telemetry/alerts';

// Search
export * from './search';

// Auth
export * from './auth';

// RBAC
export * from './rbac';

// Analytics
export * from './analytics';

// Payments
export * from './payments';

// Media & Storage
export * from './media';

// Commerce & Pricing
export * from './commerce';

// Plagiarism & Similarity Detection
export * from './similarity';

// Notifications & Communications
export * from './notifications';

// Institutions & Universities
export * from './institutions';

// Translation & Multi-language Editions
export * from './translation';

// Document Import & Parsing
export * from './import';

// Provenance Tracking & AI Writing Assistant
export * from './provenance';

// Grammar & Spell Checking (English + Hindi)
export * from './grammar';

// Book Templates & Pagination Engine
export * from './pagination';

// Self-Hosted Scheduling & Bookings (P5-T03)
export * from './scheduling';

// Verifiable Certificates — Open Badges 3.0 (P5-T08)
export * from './certificates';
// Team Book: Chapters as Projects (P4-T03)
export * from './team-books';
// Team Book Level-3 Submission to WAIMS (P4-T05)
export * from './team-book-submission';
// Free Award Nominations & Named Jury (P5-T06)
export * from './nominations';
// Event Ticketing & QR Check-in (P5-T07)
export * from './ticketing';

// Thematic Blank Books & Placement (P1-T12, P2-T16)
export * from './blank-books';
export * from './placement';
// Qrate Assessment Rubric, Grading & Scoring Cards
export * from './qrate';
// Autosave, Yjs Collaboration & Version History (P2-T04)
export * from './history';
// Submission & Editorial Review Workflow (P2-T13)
export * from './workflow';
// Book Export Pipeline (P2-T12)
export * from './export';
// Thematic Blank Books & Placement (P1-T12, P2-T16)
export * from './blank-books';

// Public REST API (OpenAPI) & API Keys (P7-T04)
export * from './public-api';

// Broadcast Requests & Interview Question Generation (P5-T02)
export * from './broadcasts';
// Audio Generation Pipeline & Audiobooks (P3-T01, P3-T02)
export * from './audio';


// Page Data APIs for Public Storefront & Admin Dashboard
export * from './page-data';

// Studio Drafts Server API (Queue v6 #6)
export * from './studio-drafts';
// Public Events & Scheduling APIs (Queue v6 #7)
export * from './public-events';
// Contact Inbox Schemas (Queue v6 #8)
export * from './contact';
// Author Earnings & Site Settings (Queue v6 #13)
export * from './studio-earnings';
// GitHub Sync Service (P0-T11)
export * from './github_sync';

// Forced Alignment & Word-Level Timings (P3-T03)
export * from './alignment';
// Membership & Paywall (P3-T06)
export * from './membership';
// Team Invites & Member Logins (P4-T02)
export * from './teams';
// LinkedIn Post Generator & 1-Click Share (P5-T01)
export * from './linkedin';
// Raw to Fine Service Flow (P6-T02)
export * from './raw-to-fine';
// Deal Pipeline / CRM-lite (P6-T03)
export * from './deals';
// RAG Engine, Vector Retrieval & Embeddings (P7-T01)
export * from './rag';
export * from './assistant';

// Academic Recommendations Engine & A/B Testing (P7-T03)
export * from './recommendations';
// Partner Webhooks (P7-T05)
export * from './webhooks';
// Official WAIMS MCP Server (P7-T06)
export * from './mcp';

// Crossref DOI Registration & Google Scholar Compliance (P7-T07)
export * from './crossref';

// Multi-channel Distribution: POD India, Ebooks, Audio (P7-T08)
export * from './distribution';

// Performance & Load Testing (P8-T02)
export * from './performance';

// DPDP Act 2023 Compliance (P8-T04)
export * from './dpdp';

// Old Site Retirement & 301 Redirects (P8-T06)
export * from './redirects';

// Manuscript Upload & Originality Checks (P2-T28)
export * from './manuscript-upload';

// Acceptance Acknowledgement Certificate Engine (P2-T24)
export * from './acceptance-certificate';
// Cover Design Storage & Render API (P2-T25b)
export * from './cover-studio';
// Downloads & Print-Ready PDF/X Pipeline (P2-T26)
export * from './downloads-print';
// Screen APIs (Task F5 for Claude's Screens)
export * from './screen-apis';
// Publishing Agreement & Pay-After-Approval (P2-T29)
export * from './publishing-agreement';




// Studio Drafts Server API (Queue v6 #6)
export * from './studio-drafts';
// Editor Roles & Profiles (P2-T22)
export { normalizeEditorTier, isEditorialReviewerRole } from './roles';
export type { EditorTier } from './roles';
export * from './editor-profiles';
// Editorial Desk Engine (P2-T21)
export * from './editorial-desk';
// Edit Log & Suggestion Trail API (P2-T23b)
export * from './edit-log';
// Publish Pipeline Backend (P2-T19 / R2)
export * from './publish-pipeline';
// ISBN / DOI Assignment (S13 / P2-T19-S3)
export * from './isbn-doi';
// Follow API for Authors and Institutions (P1-T10-S4 / S10)
export * from './follows';
// Editor Core Backend & Projects API (S12 / P2-T01 / P2-T02)
export * from './editor-schema';
export * from './projects';
