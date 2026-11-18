import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, clientIp, GitHubCreateIssueRequestSchema } from '@waims/types';
import { defaultGitHubWriteService } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'github-issues' });
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = GitHubCreateIssueRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid issue payload', details: parsed.error.issues }, { status: 400 });
    }

    const issue = await defaultGitHubWriteService.createSuggestionIssue(parsed.data, {
      userId: auth.user.id,
      userRole: auth.user.role,
      ipAddress: clientIp(request),
    });

    return NextResponse.json({ issue }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Issue creation failed' }, { status: 500 });
  }
}

