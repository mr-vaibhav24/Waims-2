import { NextRequest, NextResponse } from 'next/server';
import { defaultPaginationEngine } from '@waims/db';
import { RenderRequestSchema } from '@waims/types';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const validated = RenderRequestSchema.safeParse({
      ...body,
      bookId: id,
    });

    if (!validated.success) {
      return NextResponse.json(
        { error: 'Invalid render request', details: validated.error.errors },
        { status: 400 }
      );
    }

    const result = await defaultPaginationEngine.renderBook(validated.data);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Pagination rendering failed', details: error.message },
      { status: 500 }
    );
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    // Default preview book payload for demonstration
    const sampleRequest = {
      bookId: id,
      bookTitle: 'Scholarly Principles of Academic Publishing',
      templateId: 'academic-monograph',
      chapters: [
        {
          id: 'ch-1',
          title: 'Foundations of Modern Peer Review',
          author: 'Dr. V. Chordia',
          html: '<p>The integrity of scientific publishing relies on rigorous editorial evaluation.</p><p>Peer review provides critical scrutiny and validates reproducibility.</p>',
          footnotes: [{ index: 1, text: 'ICMJE Recommendations for Academic Publications (2024).' }],
        },
      ],
    };

    const result = await defaultPaginationEngine.renderBook(sampleRequest);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to retrieve pagination manifest', details: error.message },
      { status: 500 }
    );
  }
}
