import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  UpdateProjectInputSchema,
} from '@waims/types';
import {
  defaultAuthorProjectStore,
  ProjectError,
  logAuditEvent,
} from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, {
    limit: 120,
    windowMs: 60_000,
    bucket: 'studio-project-get',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await params;
  const project = defaultAuthorProjectStore.getProjectForOwner(id, auth.user.id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({ project });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return updateHandler(req, await params);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return updateHandler(req, await params);
}

async function updateHandler(req: NextRequest, params: { id: string }) {
  const rate = checkRateLimit(req, {
    limit: 60,
    windowMs: 60_000,
    bucket: 'studio-project-update',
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

  const parsed = UpdateProjectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid project payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id } = params;
  try {
    const project = defaultAuthorProjectStore.updateProjectForOwner(
      id,
      auth.user.id,
      parsed.data
    );

    void logAuditEvent({
      userId: auth.user.id,
      action: 'project_updated',
      resourceType: 'project',
      resourceId: project.id,
      details: parsed.data,
    });

    return NextResponse.json({ project });
  } catch (err) {
    if (err instanceof ProjectError) {
      return NextResponse.json({ error: 'Project not found' }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to update project' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, {
    limit: 30,
    windowMs: 60_000,
    bucket: 'studio-project-delete',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await params;
  try {
    defaultAuthorProjectStore.deleteProjectForOwner(id, auth.user.id);

    void logAuditEvent({
      userId: auth.user.id,
      action: 'project_deleted',
      resourceType: 'project',
      resourceId: id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof ProjectError) {
      return NextResponse.json({ error: 'Project not found' }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to delete project' }, { status: 500 });
  }
}
