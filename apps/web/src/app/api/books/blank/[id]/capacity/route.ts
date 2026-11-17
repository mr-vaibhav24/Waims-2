import { NextRequest, NextResponse } from 'next/server';
import { defaultBlankBookStore, CapacityService } from '@waims/db';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = defaultBlankBookStore.getBook(id);
  if (!book) {
    return NextResponse.json({ error: 'Blank book not found' }, { status: 404 });
  }

  const report = CapacityService.calculateCapacity(book);
  return NextResponse.json({ success: true, capacity: report });
}
