import type { UserRole } from '@waims/types';

/** Human labels and badge tones for roles (panel). */
export const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin', admin: 'WAIMS Admin', proofreader: 'Proofreader', qrate_assessor: 'Qrate assessor',
  broadcast_media: 'Broadcast team', institution_admin: 'Institution admin', institution_member: 'Institution member',
  author: 'Author', reader: 'Reader', junior_editor: 'Junior editor', senior_editor: 'Senior editor',
};

export const ROLE_TONE: Record<string, string> = {
  super_admin: 'danger', admin: 'warn', proofreader: 'info', junior_editor: 'info', senior_editor: 'info',
  qrate_assessor: 'brand', broadcast_media: 'brand', institution_admin: 'ok', institution_member: 'ok', author: '', reader: '',
};

export const roleLabel = (r: UserRole | string) => ROLE_LABEL[r] ?? r.replace(/_/g, ' ');
