import { z } from 'zod';

export const RecognitionTypeSchema = z.enum([
  'award_of_excellence',
  'lifetime_achievement',
  'fellow_of_waims',
  'distinguished_fellow'
]);
export type RecognitionType = z.infer<typeof RecognitionTypeSchema>;

export const NominationStatusSchema = z.enum([
  'candidate',
  'shortlisted',
  'nominated',
  'winner',
  'withdrawn'
]);
export type NominationStatus = z.infer<typeof NominationStatusSchema>;

export const DR_PREFIX_REGEX = /(^|\s)dr\.?(\s|$)/i;

export interface AwardCategorySpec {
  id: string;
  eventId: string;
  title: string;
  recognitionType: RecognitionType;
  criteriaText: string;
  minQrateScore: number;
  stream?: string;
  topic?: string;
  academicDegreeDisclaimer: 'Honorary recognition — not an academic degree';
  createdAt: string;
}

export interface NamedJuror {
  id: string;
  eventId: string;
  userId: string;
  fullName: string;
  affiliation: string;
  assignedCategoryIds: string[];
  createdAt: string;
}

export interface JuryCoiDeclaration {
  jurorUserId: string;
  nominationId: string;
  hasConflict: boolean;
  notes?: string;
  declaredAt: string;
}

export interface JuryScoreEntry {
  jurorUserId: string;
  jurorName: string;
  nominationId: string;
  originality: number;
  rigor: number;
  impact: number;
  weightedScore: number;
  comment?: string;
  scoredAt: string;
}

export interface NominationRecord {
  id: string;
  eventId: string;
  categoryId: string;
  recognitionType: RecognitionType;
  nomineeUserId: string;
  nomineeName: string;
  nomineeEmail: string;
  publicationId: string;
  publicationTitle: string;
  stream: string;
  topic: string;
  qrateScore: number;
  publishedAt: string;
  status: NominationStatus;
  paymentRequired: false;
  nominationFeeInr: 0;
  winningFeeInr: 0;
  academicDegreeDisclaimer: 'Honorary recognition — not an academic degree';
  scores: JuryScoreEntry[];
  averageScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryTransparencySummary {
  categoryId: string;
  title: string;
  recognitionType: RecognitionType;
  criteriaText: string;
  minQrateScore: number;
  academicDegreeDisclaimer: 'Honorary recognition — not an academic degree';
  paymentRequired: false;
  namedJury: Array<{ fullName: string; affiliation: string }>;
  nomineeCount: number;
  winnerCount: number;
  winners: Array<{
    nominationId: string;
    nomineeName: string;
    publicationTitle: string;
    averageScore: number;
  }>;
}

export const CreateNominationCategoryRequestSchema = z.object({
  eventId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(160),
  recognitionType: RecognitionTypeSchema,
  criteriaText: z.string().trim().min(20).max(4000),
  minQrateScore: z.number().min(0).max(100).default(75),
  stream: z.string().trim().max(120).optional(),
  topic: z.string().trim().max(120).optional()
});
export type CreateNominationCategoryRequest = z.input<typeof CreateNominationCategoryRequestSchema>;

export const RegisterNomineeRequestSchema = z.object({
  eventId: z.string().trim().min(1),
  categoryId: z.string().trim().min(1),
  nomineeUserId: z.string().trim().min(1),
  nomineeName: z.string().trim().min(2).max(140),
  nomineeEmail: z.string().trim().email(),
  publicationId: z.string().trim().min(1),
  publicationTitle: z.string().trim().min(3).max(240),
  stream: z.string().trim().min(2).max(120),
  topic: z.string().trim().min(2).max(120),
  qrateScore: z.number().min(0).max(100),
  publishedAt: z.string().datetime()
});
export type RegisterNomineeRequest = z.input<typeof RegisterNomineeRequestSchema>;

export const AssignJurorRequestSchema = z.object({
  eventId: z.string().trim().min(1),
  userId: z.string().trim().min(1),
  fullName: z.string().trim().min(2).max(140),
  affiliation: z.string().trim().min(2).max(200),
  assignedCategoryIds: z.array(z.string().trim().min(1)).min(1)
});
export type AssignJurorRequest = z.input<typeof AssignJurorRequestSchema>;

export const DeclareCoiRequestSchema = z.object({
  nominationId: z.string().trim().min(1),
  hasConflict: z.boolean(),
  notes: z.string().trim().max(1000).optional()
});
export type DeclareCoiRequest = z.input<typeof DeclareCoiRequestSchema>;

export const SubmitJuryScoreRequestSchema = z.object({
  originality: z.number().min(0).max(100),
  rigor: z.number().min(0).max(100),
  impact: z.number().min(0).max(100),
  comment: z.string().trim().max(1000).optional()
});
export type SubmitJuryScoreRequest = z.input<typeof SubmitJuryScoreRequestSchema>;
