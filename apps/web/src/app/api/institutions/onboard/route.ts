import { NextRequest, NextResponse } from 'next/server';
import { defaultInstitutionEngine } from '@waims/db';
import { z } from 'zod';

const OnboardInstitutionSchema = z.object({
  name: z.string().min(2),
  domain: z.string().min(3),
  contactEmail: z.string().email(),
  billingOwnerId: z.string(),
  planId: z.string().optional().default('academic_institution'),
  address: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = OnboardInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid onboarding data', details: parsed.error.issues }, { status: 400 });
    }

    const institution = defaultInstitutionEngine.createInstitution(parsed.data);
    return NextResponse.json({ institution });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
