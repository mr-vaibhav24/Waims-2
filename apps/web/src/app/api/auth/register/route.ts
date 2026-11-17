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

    const { user } = defaultAuthEngine.register(parsed.data);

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
    const message = err instanceof Error ? err.message : 'Registration failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
