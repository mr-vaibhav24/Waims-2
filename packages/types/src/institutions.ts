import { z } from 'zod';

export const InstitutionVerificationStatusSchema = z.enum(['pending', 'verified', 'rejected']);
export type InstitutionVerificationStatus = z.infer<typeof InstitutionVerificationStatusSchema>;

export const FacultyRoleSchema = z.enum([
  'admin',
  'department_head',
  'faculty_author',
  'student_researcher',
]);
export type FacultyRole = z.infer<typeof FacultyRoleSchema>;

export const FacultyMemberStatusSchema = z.enum(['active', 'invited', 'suspended']);
export type FacultyMemberStatus = z.infer<typeof FacultyMemberStatusSchema>;

export const InstitutionQuotasSchema = z.object({
  totalBooksAllowed: z.number().int(), // -1 = unlimited
  booksCreated: z.number().int().nonnegative().default(0),
  facultyMembersLimit: z.number().int().positive().default(50),
  facultyMembersCount: z.number().int().nonnegative().default(1),
  aiChecksLimit: z.number().int().default(150),
  aiChecksUsed: z.number().int().nonnegative().default(0),
});
export type InstitutionQuotas = z.infer<typeof InstitutionQuotasSchema>;

export const InstitutionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2),
  slug: z.string().min(2),
  domain: z.string().min(3), // e.g. "iitd.ac.in", "ox.ac.uk"
  verificationStatus: InstitutionVerificationStatusSchema.default('pending'),
  verificationDnsRecord: z.string().optional(),
  contactEmail: z.string().email(),
  billingOwnerId: z.string(),
  planId: z.string().default('academic_institution'),
  subscriptionId: z.string().optional(),
  quotas: InstitutionQuotasSchema,
  address: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Institution = z.infer<typeof InstitutionSchema>;

export const FacultyMemberSchema = z.object({
  id: z.string().uuid(),
  institutionId: z.string().uuid(),
  userId: z.string().optional(),
  userEmail: z.string().email(),
  userName: z.string().default('Faculty Member'),
  role: FacultyRoleSchema.default('faculty_author'),
  department: z.string().default('General Faculty'),
  status: FacultyMemberStatusSchema.default('invited'),
  invitedAt: z.string(),
  joinedAt: z.string().optional(),
});
export type FacultyMember = z.infer<typeof FacultyMemberSchema>;
