import { z } from 'zod';

export const DOI_REGEX = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/;

export const AssignIdentifiersInputSchema = z
  .object({
    isbn: z.string().trim().optional(),
    doi: z.string().trim().regex(DOI_REGEX, 'Invalid DOI format. Expected: 10.xxxx/...').optional(),
    submissionId: z.string().trim().optional(),
    bookId: z.string().trim().optional(),
  })
  .refine((data) => Boolean(data.isbn || data.doi), {
    message: 'At least one identifier (isbn or doi) must be provided',
  });

export type AssignIdentifiersInput = z.infer<typeof AssignIdentifiersInputSchema>;

export const AssignIdentifiersResponseSchema = z.object({
  success: z.boolean(),
  bookId: z.string(),
  submissionId: z.string().optional(),
  isbn: z.string().optional(),
  isbn13: z.string().optional(),
  doi: z.string().optional(),
  updatedStores: z.array(z.string()),
});

export type AssignIdentifiersResponse = z.infer<typeof AssignIdentifiersResponseSchema>;
