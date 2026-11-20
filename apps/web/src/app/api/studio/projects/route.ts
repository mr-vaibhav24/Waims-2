import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  CreateProjectInputSchema,
} from '@waims/types';
import {
  defaultAuthorProjectStore,
  logAuditEvent,
} from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, {
    limit: 60,
    windowMs: 60_000,
    bucket: 'studio-projects-list',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const projects = defaultAuthorProjectStore.listProjectsForOwner(auth.user.id);
  return NextResponse.json({
    projects,
    total: projects.length,
  });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    limit: 30,
    windowMs: 60_000,
    bucket: 'studio-projects-create',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateProjectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid project payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const project = defaultAuthorProjectStore.createProject(auth.user.id, parsed.data);

    void logAuditEvent({
      userId: auth.user.id,
      action: 'project_created',
      resourceType: 'project',
      resourceId: project.id,
      details: { title: project.title, language: project.language },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create project' }, { status: 500 });
  }
}
