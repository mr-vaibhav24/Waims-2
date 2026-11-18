import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { GitHubCreateIssueRequestSchema } from '@waims/types';
import { defaultGitHubWriteService, defaultAuthEngine } from '@waims/db';

export async function POST(request: NextRequest) {
  try {
    const sessionToken = request.cookies.get('waims_session')?.value;
    const auth = defaultAuthEngine.validateSession(sessionToken || '');
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = GitHubCreateIssueRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid issue payload', details: parsed.error.issues }, { status: 400 });
    }

    const issue = await defaultGitHubWriteService.createSuggestionIssue(parsed.data, {
      userId: auth.user.id,
      userRole: auth.user.role,
      ipAddress: request.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ issue }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Issue creation failed' }, { status: 500 });
  }
}

