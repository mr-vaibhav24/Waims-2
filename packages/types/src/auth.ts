import { z } from 'zod';
import { UserRoleSchema, type UserRole } from './roles';

export { UserRoleSchema };
export type { UserRole };

export const ADMIN_ROLES_REQUIRING_2FA = [
  'proofreader',
  'junior_editor',
  'senior_editor',
  'qrate_assessor',
  'broadcast_media',
  'admin',
  'super_admin'
] as const;

export function requiresTwoFactor(role: string): boolean {
  return (ADMIN_ROLES_REQUIRING_2FA as readonly string[]).includes(role);
}

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const RegisterRequestSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: PasswordSchema,
  role: UserRoleSchema.default('reader')
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  totpCode: z.string().regex(/^\d{6}$/, 'TOTP code must be 6 digits').optional()
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const TwoFactorVerifyRequestSchema = z.object({
  totpCode: z.string().regex(/^\d{6}$/, 'TOTP code must be 6 digits')
});
export type TwoFactorVerifyRequest = z.infer<typeof TwoFactorVerifyRequestSchema>;

export const ForgotPasswordRequestSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase()
});
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordRequestSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: PasswordSchema
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

export const SessionUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  emailVerified: z.boolean(),
  twoFactorEnabled: z.boolean(),
  twoFactorVerified: z.boolean()
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const AuthResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  user: SessionUserSchema.optional(),
  sessionToken: z.string().optional(),
  requiresTwoFactor: z.boolean().optional(),
  error: z.string().optional()
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
