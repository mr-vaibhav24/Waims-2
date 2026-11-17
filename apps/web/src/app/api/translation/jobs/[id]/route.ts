import { NextRequest, NextResponse } from 'next/server';
import { TranslationService } from '@waims/db';
import { TranslationSegmentStatusSchema } from '@waims/types';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const job = TranslationService.getJob(id);
    if (!job) {
      return NextResponse.json(
        { success: false, error: 'Translation job not found' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: job });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch translation job' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    // Check if approving entire job
    if (body.action === 'approve') {
      const reviewerId = body.reviewerId || 'current-editor';
      const reviewerNotes = body.reviewerNotes || 'Approved by human editor';
      const targetEditionId = body.targetEditionId;
      const job = TranslationService.approveJob(id, reviewerId, reviewerNotes, targetEditionId);
      return NextResponse.json({ success: true, data: job });
    }

    // Otherwise updating segment
    const { segmentId, status, editedText } = body;
    if (!segmentId) {
      return NextResponse.json(
        { success: false, error: 'segmentId is required for segment updates' },
        { status: 400 }
      );
    }

    const parsedStatus = TranslationSegmentStatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid segment status' },
        { status: 400 }
      );
    }

    const job = TranslationService.updateSegment(id, segmentId, parsedStatus.data, editedText);
    return NextResponse.json({ success: true, data: job });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update translation job' },
      { status: 500 }
    );
  }
}
