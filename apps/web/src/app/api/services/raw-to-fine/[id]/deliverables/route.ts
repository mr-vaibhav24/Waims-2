import { NextRequest, NextResponse } from 'next/server';
import {
  AttachRawToFineDeliverableInputSchema,
  toSafeErrorResponse
} from '@waims/types';
import { defaultRawToFineEngine } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    const actor = {
      id: auth.user.id,
      role: auth.user.role,
      email: auth.user.email,
      name: auth.user.name
    };

    const deliverableId = request.nextUrl.searchParams.get('deliverableId');
    const expires = request.nextUrl.searchParams.get('expires');
    const token = request.nextUrl.searchParams.get('token');

    if (deliverableId && expires && token) {
      const verified = defaultRawToFineEngine.verifySignedDeliverableLink(
        actor,
        id,
        deliverableId,
        Number(expires),
        token
      );
      return NextResponse.json(
        { success: true, verified: true, deliverable: verified },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const links = defaultRawToFineEngine.generateSignedDeliverableLinks(actor, id);
    return NextResponse.json(
      { success: true, deliverables: links },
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
    const body = await request.json();
    const parsed = AttachRawToFineDeliverableInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid deliverable payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await defaultRawToFineEngine.attachDeliverable(
      {
        id: auth.user.id,
        role: auth.user.role,
        email: auth.user.email,
        name: auth.user.name
      },
      id,
      parsed.data
    );

    return NextResponse.json(
      { success: true, order: result.order, deliverable: result.deliverable },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
