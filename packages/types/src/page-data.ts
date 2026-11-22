import { z } from 'zod';
import {
  type PaginationMeta,
  PublicCatalogTypeSchema,
  type PublicQrateCard
} from './public-api';

export const PublicCatalogStatusFilterSchema = z.enum([
  'published',
  'accepting_chapters',
  'pre_launch'
]);
export type PublicCatalogStatusFilter = z.infer<typeof PublicCatalogStatusFilterSchema>;

export const CatalogSortOptionSchema = z.enum([
  'newest',
  'oldest',
  'title_asc',
  'title_desc',
  'qrate_desc'
]);
export type CatalogSortOption = z.infer<typeof CatalogSortOptionSchema>;

export const CatalogPageQuerySchema = z.object({
  type: PublicCatalogTypeSchema.optional(),
  stream: z.string().trim().min(1).max(120).optional(),
  language: z.enum(['en', 'hi', 'bilingual']).optional(),
  status: PublicCatalogStatusFilterSchema.optional(),
  sort: CatalogSortOptionSchema.default('newest'),
  q: z.string().trim().min(1).max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});
export type CatalogPageQuery = z.input<typeof CatalogPageQuerySchema>;

export interface CatalogAuthorBrief {
  id: string;
  name: string;
  title: string | null;
  designation: string | null;
  institution: string | null;
  photoUrl: string | null;
}

export interface CatalogQrateSummary {
  overallGrade: string;
  overallScore: number;
  badgeUrl: string;
  verificationUrl: string;
  verifiedAt: string;
}

export interface CatalogPageItem {
  id: string;
  slug: string;
  type: 'book' | 'article' | 'white_paper';
  title: string;
  subtitle: string | null;
  hindiTitle: string | null;
  description: string | null;
  hindiDescription: string | null;
  bookType: 'common' | 'individual' | 'institutional' | null;
  stream: string | null;
  theme: string | null;
  keywords: string[];
  language: 'en' | 'hi' | 'bilingual';
  isbn: string | null;
  doi: string | null;
  pageCount: number;
  capacityPages: number | null;
  currentPages: number | null;
  coverUrl: string | null;
  status: 'published' | 'accepting_chapters' | 'pre_launch';
  publishedAt: string;
  isSample: boolean;
  aiAssistedPct?: number | null;
  aiDisclosureStatement?: string | null;
  authors: CatalogAuthorBrief[];
  qrate: CatalogQrateSummary | null;
}

export interface CatalogListResponse {
  items: CatalogPageItem[];
  pagination: PaginationMeta;
  filters: {
    streams: string[];
    languages: Array<'en' | 'hi' | 'bilingual'>;
  };
  sampleDataActive: boolean;
}

export interface CatalogChapterPublicSummary {
  id: string;
  chapterNumber: number;
  title: string;
  abstract: string | null;
  pageCount: number;
  wordCount: number;
  author: CatalogAuthorBrief | null;
  isPreviewFree: boolean;
}

export interface CatalogDetailResponse {
  item: CatalogPageItem;
  chapters: CatalogChapterPublicSummary[];
  authors: CatalogAuthorBrief[];
  qrate: PublicQrateCard | null;
  sampleDataActive: boolean;
}

export interface AuthorProfilePageResponse {
  author: CatalogAuthorBrief & {
    phdStream: string | null;
    academicSummary: string | null;
    orcidId: string | null;
    googleScholarId: string | null;
    websiteUrl: string | null;
    joinedAt: string;
    isSample: boolean;
  };
  works: CatalogPageItem[];
  stats: {
    totalPublishedWorks: number;
    confirmedQrateCount: number;
    averageQrateScore: number | null;
  };
  sampleDataActive: boolean;
}

export interface InstitutionPageProfile {
  id: string;
  slug: string;
  name: string;
  type: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  websiteUrl: string | null;
  about: string | null;
  logoUrl: string | null;
  verifiedAt: string | null;
  isSample: boolean;
}

export interface InstitutionPublicProfileResponse {
  institution: InstitutionPageProfile;
  members: CatalogAuthorBrief[];
  works: CatalogPageItem[];
  sampleDataActive: boolean;
}

export interface AdminDashboardStatsResponse {
  publications: {
    total: number;
    published: number;
    acceptingChapters: number;
    preLaunch: number;
    inReview: number;
    draft: number;
  };
  authors: {
    total: number;
  };
  institutions: {
    total: number;
    verified: number;
    pending: number;
  };
  qrate: {
    confirmedCards: number;
  };
  submissions: {
    total: number;
    pending: number;
  };
  sampleDataActive: boolean;
  generatedAt: string;
}
