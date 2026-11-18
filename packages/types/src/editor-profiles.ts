import { z } from 'zod';

export const EditorTierSchema = z.enum(['junior', 'senior']);

export const EditorAvailabilityStatusSchema = z.enum(['available', 'busy', 'on_leave']);
export type EditorAvailabilityStatus = z.infer<typeof EditorAvailabilityStatusSchema>;

export const DedicatedClientTypeSchema = z.enum(['institution', 'enterprise']);
export type DedicatedClientType = z.infer<typeof DedicatedClientTypeSchema>;

export const UpsertEditorProfileSchema = z.object({
  userId: z.string().min(1),
  displayName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().toLowerCase(),
  tier: EditorTierSchema,
  languages: z.array(z.string().trim().min(2).max(16)).min(1).default(['en']),
  streams: z.array(z.string().trim().min(1).max(80)).default([]),
  weeklyCapacityPoints: z.number().int().min(1).max(200).default(20),
  status: EditorAvailabilityStatusSchema.default('available'),
  leaveUntil: z.string().datetime({ offset: true }).nullable().optional(),
  institutionId: z.string().trim().min(1).nullable().optional(),
});
export type UpsertEditorProfileInput = z.input<typeof UpsertEditorProfileSchema>;

export const PatchEditorProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(160).optional(),
  tier: EditorTierSchema.optional(),
  languages: z.array(z.string().trim().min(2).max(16)).min(1).optional(),
  streams: z.array(z.string().trim().min(1).max(80)).optional(),
  weeklyCapacityPoints: z.number().int().min(1).max(200).optional(),
  status: EditorAvailabilityStatusSchema.optional(),
  leaveUntil: z.string().datetime({ offset: true }).nullable().optional(),
  institutionId: z.string().trim().min(1).nullable().optional(),
});
export type PatchEditorProfileInput = z.infer<typeof PatchEditorProfileSchema>;

export const AssignDedicatedClientSchema = z.object({
  clientName: z.string().trim().min(2).max(200),
  clientType: DedicatedClientTypeSchema.default('institution'),
  primaryEditorId: z.string().min(1),
  backupEditorId: z.string().min(1).nullable().optional(),
});
export type AssignDedicatedClientInput = z.input<typeof AssignDedicatedClientSchema>;

export interface EditorProfileRecord {
  userId: string;
  displayName: string;
  email: string;
  tier: 'junior' | 'senior';
  languages: string[];
  streams: string[];
  weeklyCapacityPoints: number;
  currentLoadPoints: number;
  status: EditorAvailabilityStatus;
  leaveUntil: string | null;
  institutionId: string | null;
  avgTurnaroundHours: number;
  approvalsCount: number;
  changesRequestedCount: number;
  lastAssignedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DedicatedClientMapping {
  clientId: string;
  clientName: string;
  clientType: DedicatedClientType;
  primaryEditorId: string;
  backupEditorId: string | null;
  updatedBy: string;
  updatedAt: string;
}

export function isEditorCurrentlyAvailable(
  profile: Pick<EditorProfileRecord, 'status' | 'leaveUntil' | 'currentLoadPoints' | 'weeklyCapacityPoints'>,
  now: Date = new Date()
): boolean {
  if (profile.status !== 'available') return false;
  if (profile.leaveUntil && Date.parse(profile.leaveUntil) > now.getTime()) return false;
  if (profile.currentLoadPoints >= profile.weeklyCapacityPoints) return false;
  return true;
}
