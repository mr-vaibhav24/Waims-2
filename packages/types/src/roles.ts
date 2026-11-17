import { z } from 'zod';

export const UserRoleSchema = z.enum([
  'reader',
  'author',
  'institution_admin',
  'institution_member',
  'proofreader',
  'qrate_assessor',
  'broadcast_media',
  'admin',
  'super_admin'
]);
export type UserRole = z.infer<typeof UserRoleSchema>;
