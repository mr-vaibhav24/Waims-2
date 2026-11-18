import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { GitHubMergePullRequestRequestSchema } from '@waims/types';
import { defaultGitHubWriteService, defaultAuthEngine } from '@waims/db';

export async function POST(request: NextRequest) {
  try {
    const sessionToken = request.cookies.get('waims_session')?.value;
    const auth = defaultAuthEngine.validateSession(sessionToken || '');
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (auth.user.role !== 'super_admin') {
      return NextResponse.json({ error: 'Forbidden: Super Admin required' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = GitHubMergePullRequestRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid merge request payload', details: parsed.error.issues }, { status: 400 });
    }

    const mergedPr = await defaultGitHubWriteService.mergePullRequest(parsed.data, {
      userId: auth.user.id,
      userRole: auth.user.role,
      ipAddress: request.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ pullRequest: mergedPr });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Merge failed' }, { status: 400 });
  }
}

