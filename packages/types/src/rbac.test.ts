import { describe, it, expect } from 'vitest';
import { can, assertCan, UserContext, ResourceContext } from './rbac';

describe('P1-T03 Roles & Permissions (RBAC) Matrix Tests', () => {
  const author1: UserContext = { id: 'user-author-1', role: 'author' };
  const author2: UserContext = { id: 'user-author-2', role: 'author' };
  const reader: UserContext = { id: 'user-reader', role: 'reader' };
  const proofreader: UserContext = { id: 'user-proofreader', role: 'proofreader' };
  const qrateAssessor: UserContext = { id: 'user-qrate', role: 'qrate_assessor' };
  const mediaUser: UserContext = { id: 'user-media', role: 'broadcast_media' };
  const instAdmin1: UserContext = { id: 'user-inst-admin-1', role: 'institution_admin', institutionId: 'inst-oxford' };
  const instAdmin2: UserContext = { id: 'user-inst-admin-2', role: 'institution_admin', institutionId: 'inst-harvard' };
  const instMember: UserContext = { id: 'user-inst-member', role: 'institution_member', institutionId: 'inst-oxford' };
  const admin: UserContext = { id: 'user-admin', role: 'admin' };
  const superAdmin: UserContext = { id: 'user-super-admin', role: 'super_admin' };

  describe('Deny-By-Default & Public Access', () => {
    it('allows unauthenticated users to read published publications only', () => {
      expect(can(null, 'publication.read.published')).toBe(true);
      expect(can(undefined, 'publication.read.published')).toBe(true);
      expect(can(null, 'publication.read.draft')).toBe(false);
      expect(can(null, 'publication.create')).toBe(false);
      expect(can(null, 'commerce.purchase')).toBe(false);
    });
  });

  describe('Role: Reader', () => {
    it('can read published publications and purchase books, but cannot edit or draft', () => {
      expect(can(reader, 'publication.read.published')).toBe(true);
      expect(can(reader, 'commerce.purchase')).toBe(true);
      expect(can(reader, 'publication.read.draft')).toBe(false);
      expect(can(reader, 'publication.create')).toBe(false);
      expect(can(reader, 'qrate.assess')).toBe(false);
      expect(can(reader, 'media.embargo.read')).toBe(false);
    });
  });

  describe('Role: Author & Ownership Scoping (IDOR Prevention)', () => {
    const draftAuthor1: ResourceContext = { authorId: 'user-author-1', status: 'draft' };
    const draftAuthor2: ResourceContext = { authorId: 'user-author-2', status: 'draft' };

    it('can view and edit own draft, but CANNOT view or edit another authors draft', () => {
      // Author 1 reading own draft
      expect(can(author1, 'publication.read.draft', draftAuthor1)).toBe(true);
      expect(can(author1, 'publication.edit.own', draftAuthor1)).toBe(true);
      expect(can(author1, 'publication.delete.own', draftAuthor1)).toBe(true);

      // Author 1 attempting IDOR on Author 2 draft
      expect(can(author1, 'publication.read.draft', draftAuthor2)).toBe(false);
      expect(can(author1, 'publication.edit.own', draftAuthor2)).toBe(false);
      expect(can(author1, 'publication.delete.own', draftAuthor2)).toBe(false);

      // Author 2 reading own draft vs Author 1 draft
      expect(can(author2, 'publication.read.draft', draftAuthor2)).toBe(true);
      expect(can(author2, 'publication.read.draft', draftAuthor1)).toBe(false);
    });

    it('can view own sales but cannot view any platform financials', () => {
      expect(can(author1, 'commerce.sales.own.view')).toBe(true);
      expect(can(author1, 'commerce.refund.process')).toBe(false);
      expect(can(author1, 'commerce.payouts.manage')).toBe(false);
    });
  });

  describe('Role: Institution Admin & Institution Scoping', () => {
    it('can manage members within own institution only', () => {
      const resOxford: ResourceContext = { institutionId: 'inst-oxford' };
      const resHarvard: ResourceContext = { institutionId: 'inst-harvard' };

      expect(can(instAdmin1, 'institution.members.manage', resOxford)).toBe(true);
      expect(can(instAdmin1, 'institution.members.manage', resHarvard)).toBe(false);
      expect(can(instAdmin2, 'institution.members.manage', resHarvard)).toBe(true);
    });

    it('institution member cannot manage institution members', () => {
      const resOxford: ResourceContext = { institutionId: 'inst-oxford' };
      expect(can(instMember, 'institution.members.manage', resOxford)).toBe(false);
      expect(can(instMember, 'publication.create')).toBe(true);
    });
  });

  describe('Role: Proofreader / Editor', () => {
    it('can review assigned submissions but not unassigned submissions', () => {
      const assigned: ResourceContext = { assignedReviewerId: 'user-proofreader' };
      const unassigned: ResourceContext = { assignedReviewerId: 'other-reviewer' };

      expect(can(proofreader, 'submission.review.assigned', assigned)).toBe(true);
      expect(can(proofreader, 'submission.review.assigned', unassigned)).toBe(false);
      expect(can(proofreader, 'qrate.assess')).toBe(false);
    });
  });

  describe('Role: Qrate Assessor', () => {
    it('can assess Qrate quality score but cannot override score', () => {
      expect(can(qrateAssessor, 'qrate.assess')).toBe(true);
      expect(can(qrateAssessor, 'qrate.override')).toBe(false);
      expect(can(qrateAssessor, 'admin.audit.view')).toBe(false);
    });
  });

  describe('Role: Broadcast & Media', () => {
    it('can access embargoed publications and press kits', () => {
      expect(can(mediaUser, 'media.embargo.read')).toBe(true);
      expect(can(mediaUser, 'media.press_kit.download')).toBe(true);
      expect(can(mediaUser, 'publication.create')).toBe(false);
      expect(can(mediaUser, 'submission.create')).toBe(false);
    });
  });

  describe('Role: WAIMS Admin', () => {
    it('can view any draft, review any submission, and process refunds, but cannot manage super-admin roles', () => {
      const draftAuthor1: ResourceContext = { authorId: 'user-author-1', status: 'draft' };

      expect(can(admin, 'publication.read.draft', draftAuthor1)).toBe(true);
      expect(can(admin, 'publication.edit.any')).toBe(true);
      expect(can(admin, 'submission.review.any')).toBe(true);
      expect(can(admin, 'qrate.override')).toBe(true);
      expect(can(admin, 'commerce.refund.process')).toBe(true);
      expect(can(admin, 'admin.audit.view')).toBe(true);
      expect(can(admin, 'admin.roles.manage')).toBe(false);
      expect(can(admin, 'admin.settings.manage')).toBe(false);
    });
  });

  describe('Role: Super Admin', () => {
    it('has universal bypass permissions for all actions and resources', () => {
      const resHarvard: ResourceContext = { institutionId: 'inst-harvard', authorId: 'any-user', status: 'draft' };

      expect(can(superAdmin, 'admin.roles.manage')).toBe(true);
      expect(can(superAdmin, 'admin.settings.manage')).toBe(true);
      expect(can(superAdmin, 'commerce.payouts.manage')).toBe(true);
      expect(can(superAdmin, 'publication.delete.any', resHarvard)).toBe(true);
      expect(can(superAdmin, 'institution.members.manage', resHarvard)).toBe(true);
    });
  });

  describe('assertCan Guard Helper', () => {
    it('throws 403 Forbidden error with role and permission details', () => {
      expect(() => {
        assertCan(reader, 'publication.create');
      }).toThrow("Forbidden: Role 'reader' lacks permission 'publication.create'");

      expect(() => {
        assertCan(author1, 'publication.create');
      }).not.toThrow();
    });
  });

  describe('P7-T04 API Key Management Permissions & Ownership Scoping', () => {
    it('denies readers and enforces ownerId isolation for authors while granting admins global management', () => {
      const ownKey: ResourceContext = { ownerId: 'user-author-1' };
      const otherKey: ResourceContext = { ownerId: 'user-author-2' };

      expect(can(null, 'api_keys.manage.own')).toBe(false);
      expect(can(reader, 'api_keys.manage.own')).toBe(false);
      expect(can(author1, 'api_keys.manage.own', ownKey)).toBe(true);
      expect(can(author1, 'api_keys.manage.own', otherKey)).toBe(false);
      expect(can(author1, 'api_keys.manage.any')).toBe(false);
      expect(can(instAdmin1, 'api_keys.manage.own')).toBe(true);
      expect(can(mediaUser, 'api_keys.manage.own')).toBe(true);
      expect(can(admin, 'api_keys.manage.any')).toBe(true);
      expect(can(superAdmin, 'api_keys.manage.any')).toBe(true);
    });
  });
});
