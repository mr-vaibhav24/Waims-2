import { z } from 'zod';

export const TeamMemberRoleSchema = z.enum(['member', 'reviewer', 'institution_admin']);
export type TeamMemberRole = z.infer<typeof TeamMemberRoleSchema>;

export const TeamInviteStatusSchema = z.enum(['pending', 'accepted', 'revoked', 'expired']);
export type TeamInviteStatus = z.infer<typeof TeamInviteStatusSchema>;

export const TeamMemberStatusSchema = z.enum(['active', 'deactivated']);
export type TeamMemberStatus = z.infer<typeof TeamMemberStatusSchema>;

export const CreateTeamInviteRequestSchema = z.object({
  institutionId: z.string().uuid(),
  email: z.string().trim().email('Valid email address required').transform((e) => e.toLowerCase()),
  name: z.string().trim().min(1, 'Member name is required').max(120),
  department: z.string().trim().max(120).optional().default('General'),
  role: TeamMemberRoleSchema.default('member'),
  expiresInDays: z.number().int().min(1).max(30).default(7)
});
export type CreateTeamInviteRequest = z.input<typeof CreateTeamInviteRequestSchema>;

export const BulkCsvInviteRequestSchema = z.object({
  institutionId: z.string().uuid(),
  csvContent: z.string().min(1, 'CSV content is required').max(512 * 1024, 'CSV exceeds 512 KB limit'),
  dryRun: z.boolean().default(true),
  allowPartial: z.boolean().default(false),
  expiresInDays: z.number().int().min(1).max(30).default(7)
});
export type BulkCsvInviteRequest = z.input<typeof BulkCsvInviteRequestSchema>;

export const AcceptTeamInviteRequestSchema = z.object({
  token: z.string().trim().min(32, 'Invalid invite token format').max(128)
});
export type AcceptTeamInviteRequest = z.infer<typeof AcceptTeamInviteRequestSchema>;

export const UpdateTeamMemberRequestSchema = z.object({
  role: TeamMemberRoleSchema.optional(),
  department: z.string().trim().min(1).max(120).optional()
});
export type UpdateTeamMemberRequest = z.infer<typeof UpdateTeamMemberRequestSchema>;

export const TeamMembersQuerySchema = z.object({
  institutionId: z.string().uuid(),
  q: z.string().trim().max(150).optional(),
  role: TeamMemberRoleSchema.optional(),
  status: TeamMemberStatusSchema.optional(),
  department: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});
export type TeamMembersQuery = z.input<typeof TeamMembersQuerySchema>;

/**
 * Public/Admin summary of an invite (NEVER includes tokenHash or raw token).
 */
export interface TeamInviteSummary {
  id: string;
  institutionId: string;
  email: string;
  name: string;
  department: string;
  role: TeamMemberRole;
  status: TeamInviteStatus;
  invitedBy: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface TeamMemberRecord {
  id: string;
  institutionId: string;
  userId: string;
  email: string;
  name: string;
  department: string;
  role: TeamMemberRole;
  status: TeamMemberStatus;
  billingExempt: true; // Institutional members are never billed (Comment 14)
  chaptersPreserved: true; // Deactivation never deletes authored chapters
  joinedAt: string;
  deactivatedAt: string | null;
  deactivatedBy: string | null;
}

export interface CsvRowValidationError {
  rowNumber: number;
  email: string;
  reason: string;
}

export interface CsvValidatedRow {
  rowNumber: number;
  name: string;
  email: string;
  department: string;
  role: TeamMemberRole;
}

export interface BulkCsvPreviewReport {
  totalRows: number;
  validRows: CsvValidatedRow[];
  errors: CsvRowValidationError[];
  duplicateEmails: string[];
  seatQuota: {
    limit: number; // -1 = unlimited
    used: number;
    available: number; // -1 = unlimited
    requested: number;
    exceedsQuota: boolean;
  };
  canCommit: boolean;
}
