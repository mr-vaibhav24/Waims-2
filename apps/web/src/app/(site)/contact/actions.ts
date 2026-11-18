'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { notifyAdminOfContactMessage } from '@waims/db';
import { contactInbox } from '../../../lib/contact-inbox';

export interface ContactState { ok: boolean; message: string }

const Body = z.object({
  topic: z.enum(['general', 'raw-to-fine', 'website', 'consultation', 'institution', 'press']),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  organisation: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10).max(4000),
});

export async function sendContactAction(_: ContactState, form: FormData): Promise<ContactState> {
  // Honeypot: real people never fill the hidden "website" field
  if (String(form.get('website') ?? '')) return { ok: true, message: 'Thanks, we have your message.' };
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'local';
  if (!contactInbox.allow(ip)) return { ok: false, message: 'Too many messages. Please try again in a few minutes.' };
  const parsed = Body.safeParse({
    topic: form.get('topic') || 'general', name: form.get('name'), email: form.get('email'),
    organisation: String(form.get('organisation') ?? '') || undefined, message: form.get('message'),
  });
  if (!parsed.success) return { ok: false, message: 'Please add your name, a valid email and a message of at least 10 characters.' };
  const saved = contactInbox.add(parsed.data);
  try { await notifyAdminOfContactMessage(saved); } catch { /* best-effort admin email notice */ }
  return { ok: true, message: 'Thanks, we have your message and will reply by email.' };
}
