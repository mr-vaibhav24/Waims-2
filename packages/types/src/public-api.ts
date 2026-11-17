import { z } from 'zod';

// ==========================================
// 1. API Key Scopes, Environments & Tiers
// ==========================================

export const ApiKeyScopeSchema = z.enum([
  'catalog:read',
  'authors:read',
  'institutions:read',
  'qrate:read',
  'search:read'
]);
export type ApiKeyScope = z.infer<typeof ApiKeyScopeSchema>;

export const ALL_API_KEY_SCOPES: readonly ApiKeyScope[] = [
  'catalog:read',
  'authors:read',
  'institutions:read',
  'qrate:read',
  'search:read'
] as const;

export const ApiKeyEnvironmentSchema = z.enum(['live', 'test']);
export type ApiKeyEnvironment = z.infer<typeof ApiKeyEnvironmentSchema>;

export const ApiKeyStatusSchema = z.enum(['active', 'revoked', 'expired']);
export type ApiKeyStatus = z.infer<typeof ApiKeyStatusSchema>;

export const ApiKeyTierSchema = z.enum(['free', 'partner', 'institution', 'enterprise']);
export type ApiKeyTier = z.infer<typeof ApiKeyTierSchema>;

export const API_KEY_TIER_LIMITS: Record<
  ApiKeyTier,
  { rateLimitPerMinute: number; dailyQuota: number; maxKeysPerUser: number; label: string }
> = {
  free: {
    rateLimitPerMinute: 60,
    dailyQuota: 5000,
    maxKeysPerUser: 3,
    label: 'Free Developer'
  },
  partner: {
    rateLimitPerMinute: 300,
    dailyQuota: 50000,
    maxKeysPerUser: 10,
    label: 'Publishing Partner'
  },
  institution: {
    rateLimitPerMinute: 600,
    dailyQuota: 150000,
    maxKeysPerUser: 20,
    label: 'Academic Institution'
  },
  enterprise: {
    rateLimitPerMinute: 2000,
    dailyQuota: 1000000,
    maxKeysPerUser: 50,
    label: 'Enterprise Syndication'
  }
};

// ==========================================
// 2. API Key Management Schemas
// ==========================================

export const CreateApiKeyRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'API key name must be at least 3 characters')
    .max(80, 'API key name cannot exceed 80 characters'),
  scopes: z
    .array(ApiKeyScopeSchema)
    .min(1, 'At least one scope must be selected')
    .transform((arr) => Array.from(new Set(arr))),
  environment: ApiKeyEnvironmentSchema.default('live'),
  tier: ApiKeyTierSchema.default('free'),
  rateLimitPerMinute: z.number().int().min(10).max(5000).optional(),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional()
});
export type CreateApiKeyRequest = z.input<typeof CreateApiKeyRequestSchema>;
export type ParsedCreateApiKeyRequest = z.infer<typeof CreateApiKeyRequestSchema>;

/**
 * Safe API key summary returned in list/detail responses.
 * NEVER includes keyHash or plaintext secret.
 */
export const ApiKeySummarySchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string(),
  institutionId: z.string().nullable().optional(),
  name: z.string(),
  keyPrefix: z.string(),
  lastFour: z.string().length(4),
  environment: ApiKeyEnvironmentSchema,
  scopes: z.array(ApiKeyScopeSchema),
  tier: ApiKeyTierSchema,
  rateLimitPerMinute: z.number().int().positive(),
  status: ApiKeyStatusSchema,
  requestCount: z.number().int().nonnegative(),
  lastUsedAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime().nullable(),
  revokedAt: z.string().datetime().nullable(),
  revokeReason: z.string().nullable().optional(),
  createdAt: z.string().datetime()
});
export type ApiKeySummary = z.infer<typeof ApiKeySummarySchema>;

export const CreateApiKeyResponseSchema = z.object({
  apiKey: ApiKeySummarySchema,
  plaintextKey: z.string(),
  warning: z.string()
});
export type CreateApiKeyResponse = z.infer<typeof CreateApiKeyResponseSchema>;

export interface ApiKeyRateLimitInfo {
  limit: number;
  remaining: number;
  resetInSeconds: number;
}

export type ApiKeyVerificationErrorCode =
  | 'API_KEY_MISSING'
  | 'API_KEY_MALFORMED'
  | 'API_KEY_INVALID'
  | 'API_KEY_REVOKED'
  | 'API_KEY_EXPIRED'
  | 'INSUFFICIENT_SCOPE'
  | 'RATE_LIMIT_EXCEEDED';

export interface ApiKeyVerificationResult {
  valid: boolean;
  apiKey?: ApiKeySummary;
  rateLimit?: ApiKeyRateLimitInfo;
  errorCode?: ApiKeyVerificationErrorCode;
  errorMessage?: string;
  httpStatus?: 401 | 403 | 429;
}

// ==========================================
// 3. Public REST API v1 Response Schemas
// ==========================================

export const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNext: z.boolean(),
  hasPrev: z.boolean()
});
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export const PublicCatalogTypeSchema = z.enum(['book', 'article', 'white_paper']);
export type PublicCatalogType = z.infer<typeof PublicCatalogTypeSchema>;

export const PublicAuthorBriefSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  title: z.string().nullable().optional(),
  institution: z.string().nullable().optional(),
  orcidId: z.string().nullable().optional()
});
export type PublicAuthorBrief = z.infer<typeof PublicAuthorBriefSchema>;

export const PublicQrateDimensionScoreSchema = z.object({
  dimension: z.enum([
    'research_depth',
    'innovation',
    'social_benefit',
    'sdg_alignment',
    'green_env',
    'energy',
    'academic_rigor',
    'contributor_credibility'
  ]),
  label: z.string(),
  score: z.number().min(0).max(10),
  weight: z.number().positive(),
  rationale: z.string().optional()
});
export type PublicQrateDimensionScore = z.infer<typeof PublicQrateDimensionScoreSchema>;

export const PublicQrateCardSchema = z.object({
  id: z.string().uuid(),
  publicationId: z.string().uuid(),
  publicationTitle: z.string(),
  publicationSlug: z.string(),
  overallGrade: z.enum(['A+++', 'A++', 'A+', 'A', 'B++', 'B+', 'B']),
  overallScore: z.number().min(0).max(10),
  dimensions: z.array(PublicQrateDimensionScoreSchema),
  badgeUrl: z.string().url(),
  verificationUrl: z.string().url(),
  verifiedAt: z.string().datetime()
});
export type PublicQrateCard = z.infer<typeof PublicQrateCardSchema>;

export const PublicCatalogItemSchema = z.object({
  id: z.string().uuid(),
  type: PublicCatalogTypeSchema,
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  hindiTitle: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  hindiDescription: z.string().nullable().optional(),
  slug: z.string(),
  bookType: z.enum(['common', 'individual', 'institutional']).nullable().optional(),
  theme: z.string().nullable().optional(),
  keywords: z.array(z.string()),
  language: z.enum(['en', 'hi', 'bilingual']),
  isbn: z.string().nullable().optional(),
  doi: z.string().nullable().optional(),
  pageCount: z.number().int().nonnegative(),
  coverUrl: z.string().nullable().optional(),
  publishedAt: z.string().datetime(),
  author: PublicAuthorBriefSchema,
  qrate: z
    .object({
      overallGrade: z.string(),
      overallScore: z.number(),
      badgeUrl: z.string().url()
    })
    .nullable()
});
export type PublicCatalogItem = z.infer<typeof PublicCatalogItemSchema>;

export const PublicAuthorProfileSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  title: z.string().nullable().optional(),
  phdStream: z.string().nullable().optional(),
  designation: z.string().nullable().optional(),
  institution: z.string().nullable().optional(),
  academicSummary: z.string().nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  orcidId: z.string().nullable().optional(),
  googleScholarId: z.string().nullable().optional(),
  websiteUrl: z.string().nullable().optional(),
  publishedWorksCount: z.number().int().nonnegative(),
  averageQrateScore: z.number().nullable(),
  joinedAt: z.string().datetime()
});
export type PublicAuthorProfile = z.infer<typeof PublicAuthorProfileSchema>;

export const PublicCatalogQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  type: PublicCatalogTypeSchema.optional(),
  theme: z.string().trim().max(100).optional(),
  language: z.enum(['en', 'hi', 'bilingual']).optional(),
  authorId: z.string().uuid().optional(),
  minQrateScore: z.coerce.number().min(0).max(10).optional(),
  sort: z.enum(['newest', 'qrate_desc', 'title_asc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
export type PublicCatalogQuery = z.input<typeof PublicCatalogQuerySchema>;

export const PublicAuthorsQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  institution: z.string().trim().max(150).optional(),
  stream: z.string().trim().max(150).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
export type PublicAuthorsQuery = z.input<typeof PublicAuthorsQuerySchema>;

export const PublicQrateQuerySchema = z.object({
  gradeBand: z.enum(['A+++', 'A++', 'A+', 'A', 'B++', 'B+', 'B']).optional(),
  minScore: z.coerce.number().min(0).max(10).optional(),
  publicationId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
export type PublicQrateQuery = z.input<typeof PublicQrateQuerySchema>;

export const PublicInstitutionProfileSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  country: z.string(),
  websiteUrl: z.string().url().nullable().optional(),
  verified: z.literal(true),
  publishedWorksCount: z.number().int().nonnegative(),
  researchersCount: z.number().int().nonnegative(),
  averageQrateScore: z.number().nullable(),
  joinedAt: z.string().datetime()
});
export type PublicInstitutionProfile = z.infer<typeof PublicInstitutionProfileSchema>;

export const PublicInstitutionsQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  country: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
export type PublicInstitutionsQuery = z.input<typeof PublicInstitutionsQuerySchema>;

export const PublicSearchEntityTypeSchema = z.enum(['publication', 'author', 'institution']);
export type PublicSearchEntityType = z.infer<typeof PublicSearchEntityTypeSchema>;

export const PublicSearchHitSchema = z.object({
  entityType: PublicSearchEntityTypeSchema,
  id: z.string().uuid(),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  slug: z.string().nullable().optional(),
  language: z.string().nullable().optional(),
  qrateGrade: z.string().nullable().optional(),
  qrateScore: z.number().nullable().optional(),
  relevanceScore: z.number().min(0).max(1),
  url: z.string()
});
export type PublicSearchHit = z.infer<typeof PublicSearchHitSchema>;

export const PublicSearchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query parameter q is required').max(200),
  entityType: z.enum(['all', 'publication', 'author', 'institution']).default('all'),
  language: z.enum(['en', 'hi', 'bilingual']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
export type PublicSearchQuery = z.input<typeof PublicSearchQuerySchema>;

export interface OpenApiDocument {
  openapi: '3.1.0';
  info: {
    title: string;
    version: string;
    summary: string;
    description: string;
    contact: {
      name: string;
      url: string;
      email: string;
    };
    license: {
      name: string;
      url: string;
    };
  };
  servers: Array<{ url: string; description: string }>;
  tags: Array<{ name: string; description: string }>;
  security: Array<Record<string, string[]>>;
  paths: Record<string, Record<string, unknown>>;
  components: {
    securitySchemes: Record<string, unknown>;
    headers: Record<string, unknown>;
    parameters: Record<string, unknown>;
    responses: Record<string, unknown>;
    schemas: Record<string, unknown>;
  };
}
