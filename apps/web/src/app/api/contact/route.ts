import { NextRequest, NextResponse } from 'next/server';
import { clientIp } from '@waims/types';
import {
  ContactSubmissionSchema,
  defaultContactInboxStore,
  notifyAdminOfContactMessage,
} from '@waims/db';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  // Honeypot: real users never fill the hidden "website" field
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true, message: 'Thanks, we have your message.' }, { status: 201 });
  }

  const ip = clientIp(req);
  if (!defaultContactInboxStore.allow(ip)) {
    return NextResponse.json(
      { error: 'Too many messages. Please try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': '600' } }
    );
  }

  const parsed = ContactSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid contact message', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const saved = defaultContactInboxStore.add({
    topic: parsed.data.topic,
    name: parsed.data.name,
    email: parsed.data.email,
    organisation: parsed.data.organisation,
    message: parsed.data.message,
  });

  // Best-effort admin notice via notifications module (never blocks submission if unconfigured)
  try {
    await notifyAdminOfContactMessage(saved);
  } catch {
    // Logged/handled internally; never fail visitor contact submission
  }

  return NextResponse.json({ ok: true, id: saved.id, createdAt: saved.createdAt }, { status: 201 });
}
