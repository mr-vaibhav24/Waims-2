import { z } from 'zod';

export const UserRoleSchema = z.enum([
  'reader',
  'author',
  'institution_admin',
  'institution_member',
  'proofreader',
  'junior_editor',
  'senior_editor',
  'qrate_assessor',
  'broadcast_media',
  'admin',
  'super_admin'
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export type EditorTier = 'junior' | 'senior';

/**
 * Maps legacy `proofreader` cleanly to `junior` editor tier so existing accounts
 * keep working seamlessly alongside the owner-approved `junior_editor` / `senior_editor` roles.
 */
export function normalizeEditorTier(role: string): EditorTier | null {
  if (role === 'proofreader' || role === 'junior_editor') return 'junior';
  if (role === 'senior_editor') return 'senior';
  return null;
}

export function isEditorialReviewerRole(role: string): boolean {
  return role === 'proofreader' || role === 'junior_editor' || role === 'senior_editor';
}
