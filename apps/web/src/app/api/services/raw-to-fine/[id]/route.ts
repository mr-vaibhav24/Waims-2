import { NextRequest, NextResponse } from 'next/server';
import {
  ConfirmRawToFineLevelInputSchema,
  HandoffToPublishingInputSchema,
  UpdateRawToFineTrackingInputSchema,
  toSafeErrorResponse
} from '@waims/types';
import { defaultRawToFineEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    const order = defaultRawToFineEngine.getOrder(
      {
        id: auth.user.id,
        role: auth.user.role,
        email: auth.user.email,
        name: auth.user.name
      },
      id
    );

    return NextResponse.json(
      { success: true, order },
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
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : 'track';

    const actor = {
      id: auth.user.id,
      role: auth.user.role,
      email: auth.user.email,
      name: auth.user.name
    };

    if (action === 'pre_assess') {
      const order = await defaultRawToFineEngine.runAiPreAssessment(actor, id);
      return NextResponse.json(
        { success: true, order },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (action === 'confirm_level') {
      const parsed = ConfirmRawToFineLevelInputSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: 'Invalid level confirmation payload', details: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const order = await defaultRawToFineEngine.confirmLevelAndQuote(actor, id, parsed.data);
      return NextResponse.json(
        { success: true, order },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (action === 'handoff') {
      const parsed = HandoffToPublishingInputSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: 'Invalid publishing handoff payload', details: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const order = await defaultRawToFineEngine.handoffToPublishing(actor, id, parsed.data);
      return NextResponse.json(
        { success: true, order },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const parsed = UpdateRawToFineTrackingInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid work tracking payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const order = await defaultRawToFineEngine.updateWorkTracking(actor, id, parsed.data);
    return NextResponse.json(
      { success: true, order },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
