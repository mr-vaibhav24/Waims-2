import { NextRequest, NextResponse } from 'next/server';
import { defaultEditorialStore } from '@waims/db';
import { MakeDecisionRequestSchema, can } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;

    const isAdminOrEditor =
      auth.user.role === 'admin' ||
      auth.user.role === 'super_admin' ||
      can(auth.user, 'admin.roles.manage');

    if (!isAdminOrEditor) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: only editorial leads and admins can record formal publication decisions' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json();

    const parsed = MakeDecisionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid decision payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await defaultEditorialStore.makeDecision(
      id,
      {
        id: auth.user.id,
        name: auth.user.name || auth.user.email,
        role: auth.user.role,
      },
      parsed.data.decision,
      parsed.data.rationale
    );

    return NextResponse.json({
      success: true,
      submission: result.submission,
      decision: result.decisionRecord,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to record decision' },
      { status: 500 }
    );
  }
}

