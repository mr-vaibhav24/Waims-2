export type AuditActionType =
  | 'role_change'
  | 'certificate_issued'
  | 'certificate_revoked'
  | 'editorial_decision'
  | 'qrate_override'
  | 'payment_completed'
  | 'payment_refunded'
  | 'chapter_admin_edit'
  | 'roadmap_write_action'
  | 'export_generated'
  | 'nomination_shortlisted'
  | 'jury_assigned'
  | 'jury_coi_declared'
  | 'jury_score_submitted'
  | 'nomination_winner_derived'
  | 'api_key_created'
  | 'api_key_revoked'
  | 'api_key_rotated'
  | 'broadcast_request_created'
  | 'broadcast_stage_changed'
  | 'broadcast_questions_updated'
  | 'site_settings_updated'
  | 'github.issue_created'
  | 'github.workflow_dispatched'
  | 'github.pr_merged'
  | 'placement_reserved'
  | 'placement_confirmed'
  | 'placement_expired'
  | 'placement_cancelled'
  | 'individual_book_created'
  | 'audio_generation_started'
  | 'audio_generation_completed'
  | 'audio_generation_cancelled'
  | 'alignment_completed'
  | 'alignment_flagged'
  | 'membership_created'
  | 'membership_renewed'
  | 'membership_renewal_failed'
  | 'membership_locked'
  | 'membership_cancelled'
  | 'pdf_watermarked'
  | 'team_invite_created'
  | 'team_invite_resent'
  | 'team_invite_revoked'
  | 'team_invite_accepted'
  | 'team_member_updated'
  | 'team_member_deactivated'
  | 'team_book_created'
  | 'team_chapter_assigned'
  | 'team_chapter_status_changed'
  | 'team_book_submitted'
  | 'team_book_submission_decision'
  | 'linkedin_post_generated'
  | 'linkedin_post_shared'
  | 'ticket_type_created'
  | 'ticket_purchased'
  | 'ticket_checked_in'
  | 'rtf_order_created'
  | 'rtf_level_confirmed'
  | 'rtf_quote_accepted'
  | 'rtf_work_updated'
  | 'rtf_deliverable_uploaded'
  | 'rtf_handed_off_publishing'
  | 'deal_created'
  | 'deal_assigned'
  | 'deal_quote_created'
  | 'deal_stage_changed'
  | 'deal_won_order_created'
  | 'whatsapp_consent_granted'
  | 'whatsapp_consent_withdrawn'
  | 'webhook_subscription_created'
  | 'webhook_subscription_deleted'
  | 'webhook_delivery_replayed'
  | 'editor_profile_updated'
  | 'editor_tier_changed'
  | 'dedicated_client_assigned'
  | 'dedicated_client_removed'
  | 'editorial_ticket_created'
  | 'editorial_ticket_reassigned'
  | 'editorial_routing_rule_updated'
  | 'editorial_sla_auto_moved'
  | 'manuscript_uploaded'
  | 'manuscript_review_requested'
  | 'acceptance_certificate_issued'
  | 'acceptance_certificate_revoked'
  | 'print_preflight_overridden'
  | 'print_pdf_generated'
  | 'publication_published'
  | 'publishing_agreement_published'
  | 'publishing_agreement_accepted'
  | 'publishing_package_paid'
  | 'publication_publish_triggered'
  | 'publishing_cancelled_breach'
  | 'project_created'
  | 'project_updated'
  | 'project_deleted'
  | 'isbn_doi_assigned'
  | 'author_followed'
  | 'author_unfollowed'
  | 'institution_followed'
  | 'institution_unfollowed';

export interface AuditPayload {
  actorId?: string;
  action: AuditActionType;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export function createAuditRecord(payload: AuditPayload) {
  return {
    actorId: payload.actorId,
    action: payload.action,
    entityType: payload.entityType,
    entityId: payload.entityId,
    metadataJson: payload.metadata ? JSON.stringify(payload.metadata) : null,
    ipAddress: payload.ipAddress,
    userAgent: payload.userAgent,
    createdAt: new Date()
  };
}

export class InMemoryAuditStore {
  private logs: Array<ReturnType<typeof createAuditRecord> & { id: string }> = [];

  public append(payload: AuditPayload) {
    const record = {
      id: `audit-${this.logs.length + 1}`,
      ...createAuditRecord(payload)
    };
    this.logs.push(record);
    return record;
  }

  public query(filter?: { entityType?: string; entityId?: string; action?: AuditActionType }) {
    return this.logs.filter(log => {
      if (filter?.entityType && log.entityType !== filter.entityType) return false;
      if (filter?.entityId && log.entityId !== filter.entityId) return false;
      if (filter?.action && log.action !== filter.action) return false;
      return true;
    });
  }

  public count() {
    return this.logs.length;
  }
}

const g_defaultAuditStore = globalThis as unknown as { __defaultAuditStore?: InMemoryAuditStore };
export const defaultAuditStore: InMemoryAuditStore = (g_defaultAuditStore.__defaultAuditStore ??= new InMemoryAuditStore());

export async function logAuditEvent(payload: {
  userId?: string;
  action: AuditActionType;
  resourceType: string;
  resourceId: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}) {
  return defaultAuditStore.append({
    actorId: payload.userId,
    action: payload.action,
    entityType: payload.resourceType,
    entityId: payload.resourceId,
    metadata: payload.details,
    ipAddress: payload.ipAddress
  });
}
