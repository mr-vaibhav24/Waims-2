import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getBarcode } from './route';

describe('R9: Studio ISBN Barcode HTTP API', () => {
  it('serves vector SVG barcode for valid ISBN-13 with caching headers', async () => {
    const req = new NextRequest('http://localhost/api/studio/barcode?isbn=978-0-306-40615-7');
    const res = await getBarcode(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    expect(res.headers.get('cache-control')).toContain('public');

    const text = await res.text();
    expect(text).toContain('<svg');
    expect(text).toContain('ISBN 978-0-306-40615-7');
  });

  it('serves raster PNG barcode when format=png requested', async () => {
    const req = new NextRequest('http://localhost/api/studio/barcode?isbn=9780306406157&format=png&width=300&height=180');
    const res = await getBarcode(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');

    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    expect(bytes[0]).toBe(0x89);
    expect(bytes[1]).toBe(0x50); // P
    expect(bytes[2]).toBe(0x4e); // N
    expect(bytes[3]).toBe(0x47); // G
  });

  it('returns 400 with safe error on missing or invalid ISBN', async () => {
    const req1 = new NextRequest('http://localhost/api/studio/barcode');
    const res1 = await getBarcode(req1);
    expect(res1.status).toBe(400);

    const req2 = new NextRequest('http://localhost/api/studio/barcode?isbn=978-invalid');
    const res2 = await getBarcode(req2);
    expect(res2.status).toBe(400);
    const json = await res2.json();
    expect(json.success).toBe(false);
  });
});
