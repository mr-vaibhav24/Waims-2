import { NextRequest, NextResponse } from 'next/server';
import { generateIsbnBarcodeSvg, generateIsbnBarcodePng, normalizeIsbn } from '@waims/db';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const isbn = url.searchParams.get('isbn');
  const format = (url.searchParams.get('format') || 'svg').toLowerCase();
  const widthParam = url.searchParams.get('width');
  const heightParam = url.searchParams.get('height');
  const includeTextParam = url.searchParams.get('includeText');

  if (!isbn) {
    return NextResponse.json(
      { success: false, error: 'Query parameter "isbn" is required.' },
      { status: 400 }
    );
  }

  const norm = normalizeIsbn(isbn);
  if (!norm.isValid) {
    return NextResponse.json(
      { success: false, error: norm.error || 'Invalid ISBN provided.' },
      { status: 400 }
    );
  }

  const width = widthParam ? Math.min(Math.max(parseInt(widthParam, 10) || 240, 80), 2000) : 240;
  const height = heightParam ? Math.min(Math.max(parseInt(heightParam, 10) || 140, 40), 2000) : 140;
  const includeText = includeTextParam !== 'false' && includeTextParam !== '0';

  if (format === 'png') {
    const pngBuffer = generateIsbnBarcodePng({
      isbn: norm.isbn13,
      width,
      height,
      includeText,
    });

    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(pngBuffer.length),
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  }

  const svg = generateIsbnBarcodeSvg({
    isbn: norm.isbn13,
    width,
    height,
    includeText,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Length': String(Buffer.byteLength(svg, 'utf8')),
      'Cache-Control': 'public, max-age=86400, immutable',
    },
  });
}
