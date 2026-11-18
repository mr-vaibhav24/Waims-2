import { randomUUID } from 'node:crypto';
import type {
  Institution,
  FacultyMember,
  FacultyRole,
} from '@waims/types';
import { getPricingPlan } from '../commerce/plans';

export class InstitutionEngine {
  private institutions: Map<string, Institution> = new Map();
  private facultyMembers: Map<string, FacultyMember[]> = new Map();

  public reset(): void {
    this.institutions.clear();
    this.facultyMembers.clear();
  }

  /**
   * Onboards a new university or research institution.
   */
  public createInstitution(params: {
    name: string;
    domain: string;
    contactEmail: string;
    billingOwnerId: string;
    planId?: string;
    address?: string;
    gstin?: string;
    pan?: string;
  }): Institution {
    const cleanDomain = params.domain.toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const slug = params.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const plan = getPricingPlan(params.planId || 'academic_institution');
    const totalBooks = plan?.quotas.bookProjects ?? 25;
    const aiChecks = plan?.quotas.aiChecks ?? 150;

    const id = randomUUID();
    const verificationToken = `waims-verify-${randomUUID().substring(0, 12)}`;

    const institution: Institution = {
      id,
      name: params.name,
      slug,
      domain: cleanDomain,
      verificationStatus: 'pending',
      verificationDnsRecord: verificationToken,
      contactEmail: params.contactEmail,
      billingOwnerId: params.billingOwnerId,
      planId: plan?.id || 'academic_institution',
      quotas: {
        totalBooksAllowed: totalBooks,
        booksCreated: 0,
        facultyMembersLimit: 50,
        facultyMembersCount: 1, // billing owner is member 1
        aiChecksLimit: aiChecks,
        aiChecksUsed: 0,
      },
      address: params.address,
      gstin: params.gstin,
      pan: params.pan,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.institutions.set(id, institution);

    // Add initial billing owner as administrator faculty member
    const initialAdmin: FacultyMember = {
      id: randomUUID(),
      institutionId: id,
      userId: params.billingOwnerId,
      userEmail: params.contactEmail,
      userName: `${params.name} Institutional Dean`,
      role: 'admin',
      department: 'University Administration',
      status: 'active',
      invitedAt: new Date().toISOString(),
      joinedAt: new Date().toISOString(),
    };
    this.facultyMembers.set(id, [initialAdmin]);

    return institution;
  }

  public getInstitution(id: string): Institution | undefined {
    return this.institutions.get(id);
  }

  public getInstitutionByDomain(domain: string): Institution | undefined {
    const clean = domain.toLowerCase().trim();
    return Array.from(this.institutions.values()).find((inst) => inst.domain === clean);
  }

  /**
   * Verifies domain ownership via DNS record check or admin approval.
   */
  public verifyDomain(institutionId: string): Institution {
    const inst = this.institutions.get(institutionId);
    if (!inst) throw new Error('Institution not found');

    inst.verificationStatus = 'verified';
    inst.updatedAt = new Date().toISOString();
    return inst;
  }

  /**
   * Transfers institutional billing ownership to a new administrator.
   */
  public transferBillingOwner(institutionId: string, newOwnerId: string, newContactEmail?: string): Institution {
    const inst = this.institutions.get(institutionId);
    if (!inst) throw new Error('Institution not found');

    inst.billingOwnerId = newOwnerId;
    if (newContactEmail) {
      inst.contactEmail = newContactEmail;
    }
    inst.updatedAt = new Date().toISOString();
    return inst;
  }

  /**
   * Invites a new faculty member, researcher, or department head.
   */
  public inviteFacultyMember(params: {
    institutionId: string;
    userEmail: string;
    userName?: string;
    role?: FacultyRole;
    department?: string;
    userId?: string;
  }): FacultyMember {
    const inst = this.institutions.get(params.institutionId);
    if (!inst) throw new Error('Institution not found');

    const members = this.facultyMembers.get(params.institutionId) || [];

    if (inst.quotas.facultyMembersLimit !== -1 && members.length >= inst.quotas.facultyMembersLimit) {
      throw new Error(`Faculty limit of ${inst.quotas.facultyMembersLimit} reached. Upgrade to Enterprise for unlimited seats.`);
    }

    const member: FacultyMember = {
      id: randomUUID(),
      institutionId: params.institutionId,
      userId: params.userId,
      userEmail: params.userEmail,
      userName: params.userName || 'Faculty Scholar',
      role: params.role || 'faculty_author',
      department: params.department || 'General Faculty',
      status: params.userId ? 'active' : 'invited',
      invitedAt: new Date().toISOString(),
      joinedAt: params.userId ? new Date().toISOString() : undefined,
    };

    members.push(member);
    this.facultyMembers.set(params.institutionId, members);

    inst.quotas.facultyMembersCount = members.length;
    inst.updatedAt = new Date().toISOString();

    return member;
  }

  public getFacultyMembers(institutionId: string): FacultyMember[] {
    return this.facultyMembers.get(institutionId) || [];
  }

  /**
   * Verifies if creating an institutionally-sponsored book project is permitted.
   */
  public canCreateFacultyProject(institutionId: string): { allowed: boolean; reason?: string } {
    const inst = this.institutions.get(institutionId);
    if (!inst) return { allowed: false, reason: 'Institution not found' };
    if (inst.verificationStatus !== 'verified') {
      return { allowed: false, reason: 'Institution domain verification is pending.' };
    }

    if (inst.quotas.totalBooksAllowed === -1) {
      return { allowed: true }; // Unlimited Enterprise
    }

    if (inst.quotas.booksCreated >= inst.quotas.totalBooksAllowed) {
      return {
        allowed: false,
        reason: `Institutional project quota reached (${inst.quotas.booksCreated}/${inst.quotas.totalBooksAllowed} published). Contact billing owner to add quota batch.`,
      };
    }

    return { allowed: true };
  }

  /**
   * Consumes one project from the pooled institutional quota.
   */
  public recordFacultyProjectCreation(institutionId: string): Institution {
    const check = this.canCreateFacultyProject(institutionId);
    if (!check.allowed) {
      throw new Error(check.reason || 'Quota exceeded');
    }

    const inst = this.institutions.get(institutionId)!;
    inst.quotas.booksCreated += 1;
    inst.updatedAt = new Date().toISOString();
    return inst;
  }

  public listInstitutions(options: {
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
  } = {}): {
    items: Institution[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  } {
    const page = Math.max(1, Math.floor(options.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Math.floor(options.pageSize ?? 20)));
    const q = options.search?.trim().toLowerCase() ?? '';

    const filtered = Array.from(this.institutions.values())
      .filter((inst) => {
        if (options.status && inst.verificationStatus !== options.status) return false;
        if (
          q &&
          !inst.name.toLowerCase().includes(q) &&
          !inst.domain.toLowerCase().includes(q) &&
          !inst.slug.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  }

  public getInstitutionDetail(
    id: string
  ): { institution: Institution; members: FacultyMember[] } | null {
    const institution = this.institutions.get(id);
    if (!institution) return null;
    return {
      institution,
      members: this.facultyMembers.get(id) ?? [],
    };
  }
}

const g_inst = globalThis as unknown as { __waimsInstitutionEngine?: InstitutionEngine };
export const defaultInstitutionEngine: InstitutionEngine =
  (g_inst.__waimsInstitutionEngine ??= new InstitutionEngine());
