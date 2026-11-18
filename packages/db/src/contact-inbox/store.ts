import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import {
  ContactSubmissionSchema,
  ContactTopicSchema,
  type ContactMessageRecord,
  type ContactSubmissionInput,
  type ContactTopic,
} from '@waims/types';
import { contactMessages } from '../schema/contact-messages';
import { NotificationService } from '../notifications/service';
import type { DbClient } from '../index';

export {
  ContactSubmissionSchema,
  ContactTopicSchema,
  type ContactMessageRecord,
  type ContactSubmissionInput,
  type ContactTopic,
};

export class ContactInboxStore {
  private items: ContactMessageRecord[] = [];
  private hits = new Map<string, number[]>();

  public allow(key: string, limit = 5, windowMs = 10 * 60_000): boolean {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }

  public add(
    m: Omit<ContactMessageRecord, 'id' | 'createdAt' | 'read' | 'readAt' | 'readBy'>
  ): ContactMessageRecord {
    const msg: ContactMessageRecord = {
      ...m,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      read: false,
      readAt: null,
      readBy: null,
    };
    this.items.unshift(msg);
    if (this.items.length > 1000) this.items.length = 1000;
    return msg;
  }

  public list(): ContactMessageRecord[] {
    return this.items;
  }

  public getById(id: string): ContactMessageRecord | null {
    return this.items.find((x) => x.id === id) ?? null;
  }

  public markRead(id: string, actorId?: string): ContactMessageRecord | null {
    const m = this.items.find((x) => x.id === id);
    if (!m) return null;
    m.read = true;
    m.readAt = new Date().toISOString();
    m.readBy = actorId ?? null;
    return m;
  }

  public clear(): void {
    this.items = [];
    this.hits.clear();
  }
}

export async function notifyAdminOfContactMessage(msg: ContactMessageRecord): Promise<boolean> {
  const adminEmail = process.env.ADMIN_CONTACT_EMAIL?.trim();
  if (!adminEmail) {
    return false;
  }

  const res = await NotificationService.notify({
    userId: 'waims-admin-inbox',
    userEmail: adminEmail,
    userName: 'WAIMS Admin',
    event: 'editorial.comment_added',
    category: 'editorial',
    channels: ['email', 'in_app'],
    title: `[WAIMS Contact · ${msg.topic}] New inquiry from ${msg.name}`,
    message: `From: ${msg.name} <${msg.email}>${msg.organisation ? ` (${msg.organisation})` : ''}\nTopic: ${msg.topic}\n\n${msg.message}`,
    actionUrl: '/admin/inbox',
    actionLabel: 'Open Admin Inbox',
  });
  return res.success;
}

export class PostgresContactInboxRepository {
  constructor(private readonly db: DbClient) {}

  public async add(
    input: Omit<ContactMessageRecord, 'id' | 'createdAt' | 'read' | 'readAt' | 'readBy'>
  ): Promise<ContactMessageRecord> {
    const [row] = await this.db
      .insert(contactMessages)
      .values({
        topic: input.topic,
        name: input.name,
        email: input.email,
        organisation: input.organisation ?? null,
        message: input.message,
        read: false,
      })
      .returning();

    return {
      id: row.id,
      topic: row.topic,
      name: row.name,
      email: row.email,
      organisation: row.organisation ?? undefined,
      message: row.message,
      createdAt: row.createdAt.toISOString(),
      read: row.read,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      readBy: row.readBy ?? null,
    };
  }

  public async list(limit = 200): Promise<ContactMessageRecord[]> {
    const rows = await this.db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      topic: row.topic,
      name: row.name,
      email: row.email,
      organisation: row.organisation ?? undefined,
      message: row.message,
      createdAt: row.createdAt.toISOString(),
      read: row.read,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      readBy: row.readBy ?? null,
    }));
  }

  public async markRead(id: string, actorId: string): Promise<ContactMessageRecord | null> {
    const [row] = await this.db
      .update(contactMessages)
      .set({
        read: true,
        readAt: new Date(),
        readBy: actorId,
      })
      .where(eq(contactMessages.id, id))
      .returning();

    if (!row) return null;
    return {
      id: row.id,
      topic: row.topic,
      name: row.name,
      email: row.email,
      organisation: row.organisation ?? undefined,
      message: row.message,
      createdAt: row.createdAt.toISOString(),
      read: row.read,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      readBy: row.readBy ?? null,
    };
  }
}

const g_contact = globalThis as unknown as { __waimsContactInboxStore?: ContactInboxStore };
export const defaultContactInboxStore: ContactInboxStore =
  (g_contact.__waimsContactInboxStore ??= new ContactInboxStore());
