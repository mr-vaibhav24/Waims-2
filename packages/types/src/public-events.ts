import { z } from 'zod';

export const PublicEventFormatSchema = z.enum(['online', 'in_person', 'hybrid']);
export type PublicEventFormat = z.infer<typeof PublicEventFormatSchema>;

export const PublicEventStatusSchema = z.enum(['draft', 'published', 'closed']);
export type PublicEventStatus = z.infer<typeof PublicEventStatusSchema>;

export const CreateEventCategorySchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Category slug must be lowercase alphanumeric with hyphens')
    .max(120)
    .optional(),
  description: z.string().trim().max(1000).optional(),
  minQrateGrade: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D']).optional(),
  maxNominees: z.number().int().min(1).max(500).optional(),
});
export type CreateEventCategoryInput = z.input<typeof CreateEventCategorySchema>;

export interface PublicEventCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  minQrateGrade: 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | null;
  maxNominees: number | null;
  createdAt: string;
}

export const CreatePublicEventSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .max(120),
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().min(5).max(500),
  description: z.string().trim().max(10000).default(''),
  format: PublicEventFormatSchema.default('online'),
  status: PublicEventStatusSchema.default('draft'),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  timezone: z.string().trim().min(1).default('Asia/Kolkata'),
  locationName: z.string().trim().max(200).optional(),
  locationUrl: z.string().url().optional(),
  registrationUrl: z.string().url().optional(),
  organizerName: z.string().trim().min(2).max(160).default('WAIMS'),
});
export type CreatePublicEventInput = z.input<typeof CreatePublicEventSchema>;

export const UpdatePublicEventSchema = CreatePublicEventSchema.partial().omit({ slug: true });
export type UpdatePublicEventInput = z.infer<typeof UpdatePublicEventSchema>;

export interface PublicEventRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  format: PublicEventFormat;
  status: PublicEventStatus;
  startsAt: string;
  endsAt: string;
  timezone: string;
  locationName: string | null;
  locationUrl: string | null;
  registrationUrl: string | null;
  organizerName: string;
  categories: PublicEventCategory[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
