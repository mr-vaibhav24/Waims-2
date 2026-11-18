import { z } from 'zod';

export const CrossrefDepositStatusSchema = z.enum([
  'pending',
  'submitted',
  'success',
  'failed',
  'needs_correction',
]);
export type CrossrefDepositStatus = z.infer<typeof CrossrefDepositStatusSchema>;

export const DoiContributorSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  orcid: z.string().regex(/^https:\/\/orcid\.org\/\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/).optional(),
  affiliation: z.string().optional(),
  role: z.enum(['author', 'editor', 'translator']).default('author'),
  sequence: z.enum(['first', 'additional']).default('additional'),
});
export type DoiContributor = z.infer<typeof DoiContributorSchema>;

export const DoiChapterMetadataSchema = z.object({
  chapterId: z.string(),
  chapterNumber: z.number().int().positive(),
  title: z.string().min(1),
  doi: z.string(),
  resourcePdpUrl: z.string().url(),
  contributors: z.array(DoiContributorSchema).min(1),
  firstPage: z.number().int().positive().optional(),
  lastPage: z.number().int().positive().optional(),
  abstract: z.string().optional(),
});
export type DoiChapterMetadata = z.infer<typeof DoiChapterMetadataSchema>;

export const DoiBookMetadataSchema = z.object({
  bookId: z.string(),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  doi: z.string(),
  resourcePdpUrl: z.string().url(),
  isbn: z.string().optional(),
  publisher: z.string().default('WAIMS Academic Press'),
  publicationYear: z.number().int().min(2000).max(2100),
  publicationMonth: z.number().int().min(1).max(12).default(1),
  publicationDay: z.number().int().min(1).max(31).default(1),
  contributors: z.array(DoiContributorSchema).min(1),
  chapters: z.array(DoiChapterMetadataSchema).default([]),
  language: z.enum(['en', 'hi', 'sa']).default('en'),
  pdfDownloadUrl: z.string().url().optional(),
  abstract: z.string().min(20),
});
export type DoiBookMetadata = z.infer<typeof DoiBookMetadataSchema>;

export const CrossrefDepositRequestSchema = z.object({
  book: DoiBookMetadataSchema,
  depositorName: z.string().optional(),
  depositorEmail: z.string().email().optional(),
  testMode: z.boolean().optional(),
});
export type CrossrefDepositRequest = z.infer<typeof CrossrefDepositRequestSchema>;

export const CrossrefDepositResponseSchema = z.object({
  batchId: z.string(),
  doi: z.string(),
  status: CrossrefDepositStatusSchema,
  message: z.string(),
  xmlPayload: z.string().optional(),
  submittedAt: z.string(),
  endpointUsed: z.string(),
  isProvisional: z.boolean().default(false),
});
export type CrossrefDepositResponse = z.infer<typeof CrossrefDepositResponseSchema>;

// Google Scholar Compliance Metadata & Checklist Schemas
export const GoogleScholarCitationMetaSchema = z.object({
  citation_title: z.string(),
  citation_author: z.array(z.string()),
  citation_publication_date: z.string(), // YYYY/MM/DD
  citation_doi: z.string().optional(),
  citation_isbn: z.string().optional(),
  citation_pdf_url: z.string().url().optional(),
  citation_abstract_html_url: z.string().url(),
  citation_language: z.string().default('en'),
  citation_publisher: z.string().default('WAIMS Academic Press'),
  citation_firstpage: z.number().optional(),
  citation_lastpage: z.number().optional(),
});
export type GoogleScholarCitationMeta = z.infer<typeof GoogleScholarCitationMetaSchema>;

export const ScholarInclusionCheckSchema = z.object({
  ruleId: z.enum(['single_paper_url', 'citation_meta_tags', 'public_abstract', 'crawlable_pdf']),
  name: z.string(),
  passed: z.boolean(),
  details: z.string(),
});
export type ScholarInclusionCheck = z.infer<typeof ScholarInclusionCheckSchema>;

export const ScholarComplianceReportSchema = z.object({
  bookId: z.string(),
  isCompliant: z.boolean(),
  checks: z.array(ScholarInclusionCheckSchema),
  generatedMetaTags: z.record(z.union([z.string(), z.array(z.string())])),
});
export type ScholarComplianceReport = z.infer<typeof ScholarComplianceReportSchema>;
