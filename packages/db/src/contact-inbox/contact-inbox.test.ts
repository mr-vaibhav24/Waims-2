import { describe, it, expect, beforeEach } from 'vitest';
import {
  ContactInboxStore,
  ContactSubmissionSchema,
  notifyAdminOfContactMessage,
} from './store';
import { defaultNotificationStore } from '../notifications/store';

describe('Queue v6 #8: ContactInboxStore & admin notice', () => {
  let store: ContactInboxStore;

  beforeEach(() => {
    store = new ContactInboxStore();
  });

  it('enforces per-IP rate limiting (5 per 10 min window)', () => {
    for (let i = 0; i < 5; i++) {
      expect(store.allow('203.0.113.10')).toBe(true);
    }
    expect(store.allow('203.0.113.10')).toBe(false);
    // Different IP is unaffected
    expect(store.allow('203.0.113.11')).toBe(true);
  });

  it('validates submissions, stores messages newest-first, and supports markRead', () => {
    const invalid = ContactSubmissionSchema.safeParse({
      topic: 'general',
      name: 'A',
      email: 'not-an-email',
      message: 'short',
    });
    expect(invalid.success).toBe(false);

    const parsed = ContactSubmissionSchema.parse({
      topic: 'institution',
      name: 'Meera Nair',
      email: 'meera@example.test',
      organisation: 'Deccan University Press',
      message: 'We would like to onboard our faculty onto WAIMS 2.0.',
    });
    const added = store.add(parsed);
    expect(added.read).toBe(false);
    expect(store.list()).toHaveLength(1);

    const marked = store.markRead(added.id, 'admin-1');
    expect(marked?.read).toBe(true);
    expect(marked?.readBy).toBe('admin-1');
    expect(marked?.readAt).toBeTruthy();
  });

  it('notifies admin via NotificationService when ADMIN_CONTACT_EMAIL is configured', async () => {
    const prev = process.env.ADMIN_CONTACT_EMAIL;
    process.env.ADMIN_CONTACT_EMAIL = 'admin-alerts@example.test';
    try {
      const msg = store.add({
        topic: 'consultation',
        name: 'Kiran Deshmukh',
        email: 'kiran@example.test',
        message: 'Requesting an editorial consultation for our anthology.',
      });
      const sent = await notifyAdminOfContactMessage(msg);
      expect(sent).toBe(true);
      const notes = defaultNotificationStore.getNotifications('waims-admin-inbox');
      expect(notes.some((n) => n.title.includes('Kiran Deshmukh'))).toBe(true);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_CONTACT_EMAIL;
      else process.env.ADMIN_CONTACT_EMAIL = prev;
    }
  });
});
