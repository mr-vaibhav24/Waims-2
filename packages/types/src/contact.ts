import { z } from 'zod';

export const ContactTopicSchema = z.enum([
  'general',
  'raw-to-fine',
  'website',
  'consultation',
  'institution',
  'press',
]);
export type ContactTopic = z.infer<typeof ContactTopicSchema>;

export const ContactSubmissionSchema = z.object({
  topic: ContactTopicSchema.default('general'),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  organisation: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10).max(4000),
  website: z.string().optional(),
});
export type ContactSubmissionInput = z.input<typeof ContactSubmissionSchema>;

export interface ContactMessageRecord {
  id: string;
  topic: string;
  name: string;
  email: string;
  organisation?: string;
  message: string;
  createdAt: string;
  read: boolean;
  readAt?: string | null;
  readBy?: string | null;
}
