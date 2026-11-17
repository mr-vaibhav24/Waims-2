import { NextRequest, NextResponse } from 'next/server';
import { defaultInstitutionEngine } from '@waims/db';
import { FacultyRoleSchema } from '@waims/types';
import { z } from 'zod';

const InviteFacultySchema = z.object({
  userEmail: z.string().email(),
  userName: z.string().optional(),
  role: FacultyRoleSchema.optional().default('faculty_author'),
  department: z.string().optional().default('General Faculty'),
  userId: z.string().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const members = defaultInstitutionEngine.getFacultyMembers(id);
    return NextResponse.json({ faculty: members });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = InviteFacultySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid faculty data', details: parsed.error.issues }, { status: 400 });
    }

    const member = defaultInstitutionEngine.inviteFacultyMember({
      institutionId: id,
      ...parsed.data,
    });

    return NextResponse.json({ member });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
