import { NextRequest, NextResponse } from 'next/server';
import { ApplySuggestionRequestSchema } from '@waims/types';
import { ProvenanceTracker } from '@waims/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get('documentId');
    if (!documentId) {
      return NextResponse.json(
        { success: false, error: 'documentId is required' },
        { status: 400 }
      );
    }

    let doc = ProvenanceTracker.getDocument(documentId);
    if (!doc) {
      doc = ProvenanceTracker.initialize(
        documentId,
        'Default manuscript baseline text initialized for provenance auditing.'
      );
    }

    return NextResponse.json({ success: true, data: doc });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to get document provenance' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ApplySuggestionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
        { status: 400 }
      );
    }

    const { documentId, startOffset, endOffset, replacementText, origin, model, promptId } =
      parsed.data;

    const updated = ProvenanceTracker.applyEdit(
      documentId,
      startOffset,
      endOffset,
      replacementText,
      origin,
      { model, promptId }
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to apply suggestion' },
      { status: 500 }
    );
  }
}
