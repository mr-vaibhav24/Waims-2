import {
  AssignDedicatedClientSchema,
  PatchEditorProfileSchema,
  UpsertEditorProfileSchema,
  isEditorCurrentlyAvailable,
  type AssignDedicatedClientInput,
  type DedicatedClientMapping,
  type EditorAvailabilityStatus,
  type EditorProfileRecord,
  type EditorTier,
  type PatchEditorProfileInput,
  type UpsertEditorProfileInput,
} from '@waims/types';
import { logAuditEvent } from '../audit';

export class EditorProfileError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'EditorProfileError';
    this.code = code;
    this.status = status;
  }
}

export interface ListEditorsFilter {
  tier?: EditorTier;
  status?: EditorAvailabilityStatus;
  language?: string;
  stream?: string;
  availableOnly?: boolean;
  now?: Date;
}

export class EditorProfileStore {
  private readonly profiles = new Map<string, EditorProfileRecord>();
  private readonly dedicatedClients = new Map<string, DedicatedClientMapping>();

  public listEditors(filter: ListEditorsFilter = {}): EditorProfileRecord[] {
    const now = filter.now ?? new Date();
    const langLower = filter.language?.trim().toLowerCase();
    const streamLower = filter.stream?.trim().toLowerCase();

    return Array.from(this.profiles.values())
      .filter((p) => {
        if (filter.tier && p.tier !== filter.tier) return false;
        if (filter.status && p.status !== filter.status) return false;
        if (langLower && !p.languages.some((l) => l.toLowerCase() === langLower)) return false;
        if (streamLower && p.streams.length > 0 && !p.streams.some((s) => s.toLowerCase() === streamLower)) {
          return false;
        }
        if (filter.availableOnly && !isEditorCurrentlyAvailable(p, now)) return false;
        return true;
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  public getEditor(userId: string): EditorProfileRecord | null {
    return this.profiles.get(userId) ?? null;
  }

  public countSeniorEditors(): number {
    let count = 0;
    for (const p of this.profiles.values()) {
      if (p.tier === 'senior') count += 1;
    }
    return count;
  }

  public async upsertProfile(
    input: UpsertEditorProfileInput,
    actorId: string
  ): Promise<EditorProfileRecord> {
    const parsed = UpsertEditorProfileSchema.parse(input);
    const existing = this.profiles.get(parsed.userId);

    // Guard: cannot demote the last remaining senior editor
    if (existing && existing.tier === 'senior' && parsed.tier !== 'senior' && this.countSeniorEditors() <= 1) {
      throw new EditorProfileError(
        'LAST_SENIOR_EDITOR',
        'Cannot demote the last remaining senior editor',
        409
      );
    }

    const now = new Date().toISOString();
    const leaveUntil = parsed.leaveUntil ?? null;
    const effectiveStatus: EditorAvailabilityStatus =
      leaveUntil && Date.parse(leaveUntil) > Date.now() ? 'on_leave' : parsed.status;

    const record: EditorProfileRecord = {
      userId: parsed.userId,
      displayName: parsed.displayName,
      email: parsed.email,
      tier: parsed.tier,
      languages: Array.from(new Set(parsed.languages.map((l) => l.toLowerCase()))),
      streams: Array.from(new Set(parsed.streams.map((s) => s.trim()))),
      weeklyCapacityPoints: parsed.weeklyCapacityPoints,
      currentLoadPoints: existing?.currentLoadPoints ?? 0,
      status: effectiveStatus,
      leaveUntil,
      institutionId: parsed.institutionId ?? null,
      avgTurnaroundHours: existing?.avgTurnaroundHours ?? 0,
      approvalsCount: existing?.approvalsCount ?? 0,
      changesRequestedCount: existing?.changesRequestedCount ?? 0,
      lastAssignedAt: existing?.lastAssignedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    this.profiles.set(record.userId, record);

    const tierChanged = existing ? existing.tier !== record.tier : true;
    await logAuditEvent({
      userId: actorId,
      action: tierChanged ? 'editor_tier_changed' : 'editor_profile_updated',
      resourceType: 'editor_profile',
      resourceId: record.userId,
      details: {
        previousTier: existing?.tier ?? null,
        tier: record.tier,
        status: record.status,
        weeklyCapacityPoints: record.weeklyCapacityPoints,
      },
    });

    return record;
  }

  public async patchProfile(
    userId: string,
    patch: PatchEditorProfileInput,
    actorId: string
  ): Promise<EditorProfileRecord | null> {
    const existing = this.profiles.get(userId);
    if (!existing) return null;

    const parsed = PatchEditorProfileSchema.parse(patch);
    if (
      parsed.tier !== undefined &&
      existing.tier === 'senior' &&
      parsed.tier !== 'senior' &&
      this.countSeniorEditors() <= 1
    ) {
      throw new EditorProfileError(
        'LAST_SENIOR_EDITOR',
        'Cannot demote the last remaining senior editor',
        409
      );
    }

    const nextLeaveUntil =
      parsed.leaveUntil !== undefined ? parsed.leaveUntil : existing.leaveUntil;
    const requestedStatus = parsed.status ?? existing.status;
    const nextStatus: EditorAvailabilityStatus =
      nextLeaveUntil && Date.parse(nextLeaveUntil) > Date.now()
        ? 'on_leave'
        : requestedStatus === 'on_leave' && !nextLeaveUntil
          ? 'available'
          : requestedStatus;

    const updated: EditorProfileRecord = {
      ...existing,
      displayName: parsed.displayName ?? existing.displayName,
      tier: parsed.tier ?? existing.tier,
      languages: parsed.languages
        ? Array.from(new Set(parsed.languages.map((l) => l.toLowerCase())))
        : existing.languages,
      streams: parsed.streams
        ? Array.from(new Set(parsed.streams.map((s) => s.trim())))
        : existing.streams,
      weeklyCapacityPoints: parsed.weeklyCapacityPoints ?? existing.weeklyCapacityPoints,
      status: nextStatus,
      leaveUntil: nextLeaveUntil,
      institutionId:
        parsed.institutionId !== undefined ? parsed.institutionId : existing.institutionId,
      updatedAt: new Date().toISOString(),
    };

    this.profiles.set(userId, updated);

    const tierChanged = parsed.tier !== undefined && parsed.tier !== existing.tier;
    await logAuditEvent({
      userId: actorId,
      action: tierChanged ? 'editor_tier_changed' : 'editor_profile_updated',
      resourceType: 'editor_profile',
      resourceId: userId,
      details: {
        previousTier: existing.tier,
        tier: updated.tier,
        status: updated.status,
        leaveUntil: updated.leaveUntil,
        weeklyCapacityPoints: updated.weeklyCapacityPoints,
      },
    });

    return updated;
  }

  public adjustLoad(userId: string, deltaPoints: number, assignedAtIso?: string): EditorProfileRecord | null {
    const existing = this.profiles.get(userId);
    if (!existing) return null;
    const nextLoad = Math.max(0, existing.currentLoadPoints + deltaPoints);
    const updated: EditorProfileRecord = {
      ...existing,
      currentLoadPoints: nextLoad,
      lastAssignedAt: assignedAtIso ?? existing.lastAssignedAt,
      updatedAt: new Date().toISOString(),
    };
    this.profiles.set(userId, updated);
    return updated;
  }

  public recordReviewOutcome(
    userId: string,
    outcome: 'approved' | 'changes_requested',
    turnaroundHours: number
  ): EditorProfileRecord | null {
    const existing = this.profiles.get(userId);
    if (!existing) return null;

    const prevCompleted = existing.approvalsCount + existing.changesRequestedCount;
    const safeHours = Math.max(0, turnaroundHours);
    const nextCompleted = prevCompleted + 1;
    const nextAvg =
      prevCompleted === 0
        ? safeHours
        : Number(((existing.avgTurnaroundHours * prevCompleted + safeHours) / nextCompleted).toFixed(2));

    const updated: EditorProfileRecord = {
      ...existing,
      approvalsCount: existing.approvalsCount + (outcome === 'approved' ? 1 : 0),
      changesRequestedCount:
        existing.changesRequestedCount + (outcome === 'changes_requested' ? 1 : 0),
      avgTurnaroundHours: nextAvg,
      updatedAt: new Date().toISOString(),
    };
    this.profiles.set(userId, updated);
    return updated;
  }

  public async setDedicatedClient(
    clientId: string,
    input: AssignDedicatedClientInput,
    actorId: string
  ): Promise<DedicatedClientMapping> {
    const cleanClientId = clientId.trim();
    if (!cleanClientId) {
      throw new EditorProfileError('INVALID_CLIENT', 'clientId is required', 400);
    }

    const parsed = AssignDedicatedClientSchema.parse(input);
    if (!this.profiles.has(parsed.primaryEditorId)) {
      throw new EditorProfileError('EDITOR_NOT_FOUND', 'Primary editor profile not found', 404);
    }
    const backupId = parsed.backupEditorId ?? null;
    if (backupId) {
      if (backupId === parsed.primaryEditorId) {
        throw new EditorProfileError(
          'DUPLICATE_BACKUP',
          'Backup editor must be different from primary editor',
          400
        );
      }
      if (!this.profiles.has(backupId)) {
        throw new EditorProfileError('EDITOR_NOT_FOUND', 'Backup editor profile not found', 404);
      }
    }

    const mapping: DedicatedClientMapping = {
      clientId: cleanClientId,
      clientName: parsed.clientName,
      clientType: parsed.clientType,
      primaryEditorId: parsed.primaryEditorId,
      backupEditorId: backupId,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    };
    this.dedicatedClients.set(cleanClientId, mapping);

    await logAuditEvent({
      userId: actorId,
      action: 'dedicated_client_assigned',
      resourceType: 'editor_dedicated_client',
      resourceId: cleanClientId,
      details: {
        clientName: mapping.clientName,
        clientType: mapping.clientType,
        primaryEditorId: mapping.primaryEditorId,
        backupEditorId: mapping.backupEditorId,
      },
    });

    return mapping;
  }

  public getDedicatedClient(clientId: string): DedicatedClientMapping | null {
    return this.dedicatedClients.get(clientId.trim()) ?? null;
  }

  public listDedicatedClients(editorUserId?: string): DedicatedClientMapping[] {
    const all = Array.from(this.dedicatedClients.values());
    if (!editorUserId) return all.sort((a, b) => a.clientName.localeCompare(b.clientName));
    return all
      .filter((m) => m.primaryEditorId === editorUserId || m.backupEditorId === editorUserId)
      .sort((a, b) => a.clientName.localeCompare(b.clientName));
  }

  public async removeDedicatedClient(clientId: string, actorId: string): Promise<boolean> {
    const cleanId = clientId.trim();
    const existed = this.dedicatedClients.delete(cleanId);
    if (existed) {
      await logAuditEvent({
        userId: actorId,
        action: 'dedicated_client_removed',
        resourceType: 'editor_dedicated_client',
        resourceId: cleanId,
      });
    }
    return existed;
  }

  public clear(): void {
    this.profiles.clear();
    this.dedicatedClients.clear();
  }
}

const g_editorProfiles = globalThis as unknown as {
  __waimsEditorProfileStore?: EditorProfileStore;
};
export const defaultEditorProfileStore: EditorProfileStore =
  (g_editorProfiles.__waimsEditorProfileStore ??= new EditorProfileStore());
