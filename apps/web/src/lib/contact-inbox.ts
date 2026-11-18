import {
  defaultContactInboxStore,
  type ContactMessageRecord,
} from '@waims/db';

export type ContactMessage = ContactMessageRecord;
export const contactInbox = defaultContactInboxStore;
