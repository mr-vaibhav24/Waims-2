import { z } from 'zod';
import { UserRole } from './roles';

export const PermissionSchema = z.enum([
  // Publications & Reading
  'publication.read.published',
  'publication.read.draft',
  'publication.create',
  'publication.edit.own',
  'publication.edit.any',
  'publication.delete.own',
  'publication.delete.any',
  'publication.publish',

  // Submissions & Editorial Review
  'submission.create',
  'submission.review.assigned',
  'submission.review.any',
  'editorial.review.junior',
  'editorial.review.senior',
  'editorial.assign',
  'editorial.reassign',
  'editorial.profile.manage',

  // Qrate Quality Assessment
  'qrate.assess',
  'qrate.override',

  // Broadcast & Press Media
  'media.embargo.read',
  'media.press_kit.download',

  // Institution Management
  'institution.members.manage',
  'institution.analytics.view',
  'institution.billing.manage',

  // Commerce & Financials
  'commerce.purchase',
  'commerce.sales.own.view',
  'commerce.refund.process',
  'commerce.payouts.manage',

  // Public API & Developer Keys
  'api_keys.manage.own',
  'api_keys.manage.any',

  // System & Administration
  'admin.audit.view',
  'admin.roles.manage',
  'admin.settings.manage'
]);
export type Permission = z.infer<typeof PermissionSchema>;

const JUNIOR_EDITOR_PERMISSIONS: readonly Permission[] = [
  'publication.read.published',
  'publication.read.draft',
  'submission.review.assigned',
  'editorial.review.junior',
  'commerce.purchase'
];

// Baseline role to permissions grant mapping (Deny-by-default)
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  reader: [
    'publication.read.published',
    'commerce.purchase'
  ],

  author: [
    'publication.read.published',
    'publication.read.draft',
    'publication.create',
    'publication.edit.own',
    'publication.delete.own',
    'submission.create',
    'commerce.purchase',
    'commerce.sales.own.view',
    'api_keys.manage.own'
  ],

  institution_member: [
    'publication.read.published',
    'publication.read.draft',
    'publication.create',
    'publication.edit.own',
    'submission.create',
    'commerce.purchase'
  ],

  institution_admin: [
    'publication.read.published',
    'publication.read.draft',
    'publication.create',
    'publication.edit.own',
    'submission.create',
    'institution.members.manage',
    'institution.analytics.view',
    'institution.billing.manage',
    'commerce.purchase',
    'api_keys.manage.own'
  ],

  // Legacy role mapped seamlessly to junior_editor (zero permissions removed)
  proofreader: JUNIOR_EDITOR_PERMISSIONS,

  junior_editor: JUNIOR_EDITOR_PERMISSIONS,

  senior_editor: [
    'publication.read.published',
    'publication.read.draft',
    'submission.review.assigned',
    'editorial.review.junior',
    'editorial.review.senior',
    'commerce.purchase'
  ],

  qrate_assessor: [
    'publication.read.published',
    'publication.read.draft',
    'submission.review.assigned',
    'qrate.assess',
    'commerce.purchase'
  ],

  broadcast_media: [
    'publication.read.published',
    'media.embargo.read',
    'media.press_kit.download',
    'commerce.purchase',
    'api_keys.manage.own'
  ],

  admin: [
    'publication.read.published',
    'publication.read.draft',
    'publication.create',
    'publication.edit.own',
    'publication.edit.any',
    'publication.delete.own',
    'publication.delete.any',
    'publication.publish',
    'submission.create',
    'submission.review.assigned',
    'submission.review.any',
    'editorial.review.junior',
    'editorial.review.senior',
    'editorial.assign',
    'editorial.reassign',
    'editorial.profile.manage',
    'qrate.assess',
    'qrate.override',
    'media.embargo.read',
    'media.press_kit.download',
    'institution.members.manage',
    'institution.analytics.view',
    'commerce.purchase',
    'commerce.sales.own.view',
    'commerce.refund.process',
    'api_keys.manage.own',
    'api_keys.manage.any',
    'admin.audit.view'
  ],

  super_admin: [
    'publication.read.published',
    'publication.read.draft',
    'publication.create',
    'publication.edit.own',
    'publication.edit.any',
    'publication.delete.own',
    'publication.delete.any',
    'publication.publish',
    'submission.create',
    'submission.review.assigned',
    'submission.review.any',
    'editorial.review.junior',
    'editorial.review.senior',
    'editorial.assign',
    'editorial.reassign',
    'editorial.profile.manage',
    'qrate.assess',
    'qrate.override',
    'media.embargo.read',
    'media.press_kit.download',
    'institution.members.manage',
    'institution.analytics.view',
    'institution.billing.manage',
    'commerce.purchase',
    'commerce.sales.own.view',
    'commerce.refund.process',
    'commerce.payouts.manage',
    'api_keys.manage.own',
    'api_keys.manage.any',
    'admin.audit.view',
    'admin.roles.manage',
    'admin.settings.manage'
  ]
};

export interface UserContext {
  id: string;
  role: UserRole;
  institutionId?: string | null;
}

export interface ResourceContext {
  authorId?: string;
  ownerId?: string;
  institutionId?: string | null;
  status?: string;
  assignedReviewerId?: string;
}

/**
 * High-performance deny-by-default permission check function
 */
export function can(
  user: UserContext | null | undefined,
  permission: Permission,
  resource?: ResourceContext
): boolean {
  // Public access check
  if (!user) {
    return permission === 'publication.read.published';
  }

  // Super Admin has universal access
  if (user.role === 'super_admin') {
    return true;
  }

  // Check base role permission grants
  const userPermissions = ROLE_PERMISSIONS[user.role] || [];
  if (!userPermissions.includes(permission)) {
    return false;
  }

  // Contextual ownership / scoping rules
  if (resource) {
    // Draft visibility: only the author or elevated reviewer/admin can read drafts
    if (permission === 'publication.read.draft') {
      if (resource.status === 'draft') {
        if (resource.authorId && resource.authorId !== user.id) {
          // Allowed if user is admin, or assigned reviewer
          if (user.role === 'admin') return true;
          if (resource.assignedReviewerId && resource.assignedReviewerId === user.id) return true;
          return false;
        }
      }
    }

    // Edit own publication check
    if (permission === 'publication.edit.own') {
      if (resource.authorId && resource.authorId !== user.id) {
        return false;
      }
    }

    // Delete own publication check
    if (permission === 'publication.delete.own') {
      if (resource.authorId && resource.authorId !== user.id) {
        return false;
      }
    }

    // Assigned review check (includes junior/senior editorial review scoping)
    if (
      permission === 'submission.review.assigned' ||
      permission === 'editorial.review.junior' ||
      permission === 'editorial.review.senior'
    ) {
      if (user.role !== 'admin' && resource.assignedReviewerId && resource.assignedReviewerId !== user.id) {
        return false;
      }
    }

    // Institution scoping check
    if (permission === 'institution.members.manage') {
      if (user.role === 'institution_admin') {
        if (resource.institutionId && resource.institutionId !== user.institutionId) {
          return false;
        }
      }
    }

    // Own API key scoping check (IDOR prevention)
    if (permission === 'api_keys.manage.own') {
      const resourceOwner = resource.ownerId ?? resource.authorId;
      if (resourceOwner && resourceOwner !== user.id) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Throw 403 Forbidden error if user lacks permission
 */
export function assertCan(
  user: UserContext | null | undefined,
  permission: Permission,
  resource?: ResourceContext
): void {
  if (!can(user, permission, resource)) {
    const role = user ? user.role : 'unauthenticated';
    throw new Error(`Forbidden: Role '${role}' lacks permission '${permission}'`);
  }
}
