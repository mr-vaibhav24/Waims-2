import { z } from 'zod';

export const SearchQuerySchema = z.object({
  q: z.string().default(''),
  lang: z.enum(['en', 'hi', 'all']).default('all'),
  bookType: z.enum(['common', 'individual', 'institutional', 'all']).default('all'),
  status: z.enum(['draft', 'pre_launch', 'accepting_chapters', 'review', 'published', 'archived', 'all']).default('published'),
  theme: z.string().optional(),
  minPages: z.coerce.number().int().min(0).optional(),
  maxPages: z.coerce.number().int().min(0).optional(),
  sortBy: z.enum(['relevance', 'date_desc', 'pages_desc', 'title_asc']).default('relevance'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

export const SearchResultItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  hindiTitle: z.string().nullable().optional(),
  slug: z.string(),
  bookType: z.string(),
  theme: z.string().nullable().optional(),
  status: z.string(),
  language: z.string(),
  capacityPages: z.number(),
  currentPages: z.number(),
  coverUrl: z.string().nullable().optional(),
  authorName: z.string().optional(),
  relevanceScore: z.number().optional(),
  snippet: z.string().optional(),
});
export type SearchResultItem = z.infer<typeof SearchResultItemSchema>;

export const SearchResponseSchema = z.object({
  results: z.array(SearchResultItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  latencyMs: z.number().nonnegative(),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;
