import { describe, it, expect, beforeEach } from 'vitest';
import { defaultInstitutionEngine } from './index';

describe('P4-T01 Institution Accounts & Yearly Subscriptions', () => {
  beforeEach(() => {
    defaultInstitutionEngine.reset();
  });

  describe('Onboarding & Domain Verification', () => {
    it('creates institution with clean slug, domain and DNS verification record', () => {
      const inst = defaultInstitutionEngine.createInstitution({
        name: 'Oxford University Academic Press',
        domain: 'https://ox.ac.uk/research',
        contactEmail: 'admin@ox.ac.uk',
        billingOwnerId: 'user_oxford_dean',
      });

      expect(inst.id).toBeDefined();
      expect(inst.domain).toBe('ox.ac.uk');
      expect(inst.slug).toBe('oxford-university-academic-press');
      expect(inst.verificationStatus).toBe('pending');
      expect(inst.verificationDnsRecord).toContain('waims-verify-');
      expect(inst.quotas.totalBooksAllowed).toBe(25);
      expect(inst.quotas.booksCreated).toBe(0);

      // Verify domain
      const verified = defaultInstitutionEngine.verifyDomain(inst.id);
      expect(verified.verificationStatus).toBe('verified');
    });

    it('transfers billing ownership correctly', () => {
      const inst = defaultInstitutionEngine.createInstitution({
        name: 'Cambridge University',
        domain: 'cam.ac.uk',
        contactEmail: 'dean@cam.ac.uk',
        billingOwnerId: 'user_dean_01',
      });

      const updated = defaultInstitutionEngine.transferBillingOwner(
        inst.id,
        'user_dean_02',
        'new.dean@cam.ac.uk'
      );

      expect(updated.billingOwnerId).toBe('user_dean_02');
      expect(updated.contactEmail).toBe('new.dean@cam.ac.uk');
    });
  });

  describe('Quota Pooling & Publishing Gating', () => {
    it('enforces pooled book project quotas for faculty members', () => {
      const inst = defaultInstitutionEngine.createInstitution({
        name: 'Indian Institute of Technology Delhi',
        domain: 'iitd.ac.in',
        contactEmail: 'dean@iitd.ac.in',
        billingOwnerId: 'user_iitd_admin',
      });

      // Cannot publish while pending verification
      expect(defaultInstitutionEngine.canCreateFacultyProject(inst.id).allowed).toBe(false);

      // Verify domain
      defaultInstitutionEngine.verifyDomain(inst.id);
      expect(defaultInstitutionEngine.canCreateFacultyProject(inst.id).allowed).toBe(true);

      // Set quota to 2 for test
      inst.quotas.totalBooksAllowed = 2;

      // Project 1
      defaultInstitutionEngine.recordFacultyProjectCreation(inst.id);
      expect(inst.quotas.booksCreated).toBe(1);

      // Project 2
      defaultInstitutionEngine.recordFacultyProjectCreation(inst.id);
      expect(inst.quotas.booksCreated).toBe(2);

      // Project 3 blocked
      const check3 = defaultInstitutionEngine.canCreateFacultyProject(inst.id);
      expect(check3.allowed).toBe(false);
      expect(check3.reason).toContain('quota reached');
    });
  });

  describe('Faculty Roster & Seat Allocation', () => {
    it('invites faculty members and enforces seat limits', () => {
      const inst = defaultInstitutionEngine.createInstitution({
        name: 'Harvard Medical School',
        domain: 'hms.harvard.edu',
        contactEmail: 'admin@hms.harvard.edu',
        billingOwnerId: 'user_hms_admin',
      });

      inst.quotas.facultyMembersLimit = 2; // seat limit 2 (initial admin + 1 invite)

      const f1 = defaultInstitutionEngine.inviteFacultyMember({
        institutionId: inst.id,
        userEmail: 'professor.smith@hms.harvard.edu',
        userName: 'Prof. Smith',
        role: 'department_head',
        department: 'Biochemistry',
      });

      expect(f1.role).toBe('department_head');
      expect(f1.status).toBe('invited');
      expect(defaultInstitutionEngine.getFacultyMembers(inst.id).length).toBe(2);

      // Exceeding seat limit throws
      expect(() => {
        defaultInstitutionEngine.inviteFacultyMember({
          institutionId: inst.id,
          userEmail: 'scholar3@hms.harvard.edu',
        });
      }).toThrow(/Faculty limit/);
    });
  });
});
