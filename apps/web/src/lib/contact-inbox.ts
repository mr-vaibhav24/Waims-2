/*
 * Contact inbox (in-memory until Postgres; one instance per server process).
 * Stores only what the visitor typed; staff read it in /admin/inbox. Simple per-IP rate limit.
 */
export interface ContactMessage { id: string; topic: string; name: string; email: string; organisation?: string; message: string; createdAt: string; read: boolean }

class ContactInbox {
  private items: ContactMessage[] = [];
  private hits = new Map<string, number[]>();

  allow(key: string, limit = 5, windowMs = 10 * 60_000): boolean {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) { this.hits.set(key, recent); return false; }
    recent.push(now); this.hits.set(key, recent);
    return true;
  }
  add(m: Omit<ContactMessage, 'id' | 'createdAt' | 'read'>): ContactMessage {
    const msg = { ...m, id: crypto.randomUUID(), createdAt: new Date().toISOString(), read: false };
    this.items.unshift(msg);
    if (this.items.length > 1000) this.items.length = 1000;
    return msg;
  }
  list(): ContactMessage[] { return this.items; }
  markRead(id: string) { const m = this.items.find((x) => x.id === id); if (m) m.read = true; }
}

const g = globalThis as unknown as { __waimsContactInbox?: ContactInbox };
export const contactInbox: ContactInbox = (g.__waimsContactInbox ??= new ContactInbox());
