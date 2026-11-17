import { NextRequest, NextResponse } from 'next/server';
import { defaultInstitutionEngine } from '@waims/db';
import { z } from 'zod';

const UpdateInstitutionSchema = z.object({
  action: z.enum(['verify_domain', 'transfer_billing']),
  newBillingOwnerId: z.string().optional(),
  newContactEmail: z.string().email().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const inst = defaultInstitutionEngine.getInstitution(id);
    if (!inst) {
      return NextResponse.json({ error: 'Institution not found' }, { status: 404 });
    }
    return NextResponse.json({ institution: inst });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid update payload', details: parsed.error.issues }, { status: 400 });
    }

    if (parsed.data.action === 'verify_domain') {
      const inst = defaultInstitutionEngine.verifyDomain(id);
      return NextResponse.json({ institution: inst });
    } else if (parsed.data.action === 'transfer_billing') {
      if (!parsed.data.newBillingOwnerId) {
        return NextResponse.json({ error: 'newBillingOwnerId is required' }, { status: 400 });
      }
      const inst = defaultInstitutionEngine.transferBillingOwner(
        id,
        parsed.data.newBillingOwnerId,
        parsed.data.newContactEmail
      );
      return NextResponse.json({ institution: inst });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
