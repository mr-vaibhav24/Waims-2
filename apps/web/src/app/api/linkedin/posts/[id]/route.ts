import { NextRequest, NextResponse } from 'next/server';
import {
  MarkLinkedInSharedInputSchema,
  UpdateLinkedInPostInputSchema,
  toSafeErrorResponse
} from '@waims/types';
import { defaultLinkedInPostEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    const post = defaultLinkedInPostEngine.getPost(
      { id: auth.user.id, role: auth.user.role, name: auth.user.name },
      id
    );

    return NextResponse.json(
      { success: true, post },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateLinkedInPostInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid post edit payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const post = defaultLinkedInPostEngine.updatePost(
      { id: auth.user.id, role: auth.user.role, name: auth.user.name },
      id,
      parsed.data
    );

    return NextResponse.json(
      { success: true, post },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    let body: unknown = {};
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        body = JSON.parse(text);
      }
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = MarkLinkedInSharedInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid share checkpoint payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const post = await defaultLinkedInPostEngine.markShared(
      { id: auth.user.id, role: auth.user.role, name: auth.user.name },
      id,
      parsed.data
    );

    return NextResponse.json(
      { success: true, post },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
