import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, clientIp, GitHubMergePullRequestRequestSchema } from '@waims/types';
import { defaultGitHubWriteService } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, { limit: 15, windowMs: 60_000, bucket: 'github-merge' });
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Super Admin required' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = GitHubMergePullRequestRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid merge request payload', details: parsed.error.issues }, { status: 400 });
    }

    const mergedPr = await defaultGitHubWriteService.mergePullRequest(parsed.data, {
      userId: auth.user.id,
      userRole: auth.user.role,
      ipAddress: clientIp(request),
    });

    return NextResponse.json({ pullRequest: mergedPr });
  } catch {
    return NextResponse.json({ error: 'Pull request merge failed' }, { status: 400 });
  }
}

