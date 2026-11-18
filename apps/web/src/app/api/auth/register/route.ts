import { NextRequest, NextResponse } from 'next/server';
import { RegisterRequestSchema, checkRateLimit } from '@waims/types';
import { defaultAuthEngine } from '@waims/db';

export async function POST(request: NextRequest) {
  // Rate limit registration: 10 registrations per 15 minutes per IP
  const rateLimit = checkRateLimit(request, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again later.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = RegisterRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 }
      );
    }

    // SECURITY (A01): self sign-up may only create reader or author accounts. Staff roles are
    // granted by a Super Admin in the panel (audited), never chosen by the client.
    const role = parsed.data.role === 'author' ? 'author' : 'reader';
    const { user } = defaultAuthEngine.register({ ...parsed.data, role });

    return NextResponse.json(
      {
        success: true,
        message: 'Registration successful. Please verify your email.',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    // Generic message only (no internal error text). Same wording whether or not the email exists.
    void err;
    return NextResponse.json({ error: 'Registration failed. Check your details or sign in if you already have an account.' }, { status: 400 });
  }
}
