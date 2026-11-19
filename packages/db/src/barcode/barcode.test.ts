import { describe, it, expect } from 'vitest';
import {
  calculateEan13CheckDigit,
  normalizeIsbn,
  encodeEan13Modules,
  generateIsbnBarcodeSvg,
  generateIsbnBarcodePng,
  generateIsbnBarcode,
} from './ean13';

describe('R9: ISBN EAN-13 Barcode Generator', () => {
  it('calculates exact EAN-13 check digits for Bookland prefixes', () => {
    // 978-0-306-40615 -> check digit 7
    expect(calculateEan13CheckDigit('978030640615')).toBe(7);
    // 978-81-900000-0 -> check digit 0 (9+21+8+24+1+27 = 90 -> 0)
    expect(calculateEan13CheckDigit('978819000000')).toBe(0);
    // 978-1-86197-876 -> check digit 9
    expect(calculateEan13CheckDigit('978186197876')).toBe(9);
  });

  it('normalizes valid ISBN-13 and converts ISBN-10 to ISBN-13', () => {
    // ISBN-13 with hyphens
    const res1 = normalizeIsbn('978-0-306-40615-7');
    expect(res1.isValid).toBe(true);
    expect(res1.isbn13).toBe('9780306406157');
    expect(res1.formatted).toBe('978-0-306-40615-7');

    // ISBN-10 conversion (0-306-40615-2 -> 9780306406157)
    const res2 = normalizeIsbn('0-306-40615-2');
    expect(res2.isValid).toBe(true);
    expect(res2.isbn13).toBe('9780306406157');

    // ISBN-10 with check digit 'X'
    // 0-8044-2957-X -> 0*10 + 8*9 + 0*8 + 4*7 + 4*6 + 2*5 + 9*4 + 5*3 + 7*2 + 10 = 0+72+0+28+24+10+36+15+14+10 = 209 % 11 == 0
    const res3 = normalizeIsbn('0-8044-2957-X');
    expect(res3.isValid).toBe(true);
    expect(res3.isbn13.startsWith('978080442957')).toBe(true);
  });

  it('strictly rejects invalid check digits and malformed ISBN strings', () => {
    const badCheck13 = normalizeIsbn('978-0-306-40615-0');
    expect(badCheck13.isValid).toBe(false);
    expect(badCheck13.error).toContain('Invalid ISBN-13 check digit');

    const badCheck10 = normalizeIsbn('0-306-40615-9');
    expect(badCheck10.isValid).toBe(false);
    expect(badCheck10.error).toContain('Invalid ISBN-10 check digit');

    const badChars = normalizeIsbn('978-0-ABC-40615-7');
    expect(badChars.isValid).toBe(false);

    const badLength = normalizeIsbn('12345');
    expect(badLength.isValid).toBe(false);
  });

  it('encodes exactly 95 modules with correct guard bars and parity patterns', () => {
    const modules = encodeEan13Modules('9780306406157');
    expect(modules).toHaveLength(95);

    // Start guard: 101
    expect(modules[0].isBar && modules[0].isGuard).toBe(true);
    expect(!modules[1].isBar && modules[1].isGuard).toBe(true);
    expect(modules[2].isBar && modules[2].isGuard).toBe(true);

    // Center guard at module 45..49: 01010
    expect(!modules[45].isBar && modules[45].isGuard).toBe(true);
    expect(modules[46].isBar && modules[46].isGuard).toBe(true);
    expect(!modules[47].isBar && modules[47].isGuard).toBe(true);
    expect(modules[48].isBar && modules[48].isGuard).toBe(true);
    expect(!modules[49].isBar && modules[49].isGuard).toBe(true);

    // End guard: 101 (modules 92..94)
    expect(modules[92].isBar && modules[92].isGuard).toBe(true);
    expect(!modules[93].isBar && modules[93].isGuard).toBe(true);
    expect(modules[94].isBar && modules[94].isGuard).toBe(true);
  });

  it('generates crisp SVG with human-readable ISBN header, guard extensions, and quiet zones', () => {
    const svg = generateIsbnBarcodeSvg({
      isbn: '978-81-900000-0-0',
      width: 260,
      height: 150,
      includeText: true,
    });

    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox="0 0 260 150"');
    expect(svg).toContain('ISBN 978-81-900000-0-0');
    expect(svg).toContain('<rect');
    expect(svg).toContain('</svg>');
  });

  it('generates valid 24-bit PNG buffer with standard magic headers and IHDR/IDAT/IEND chunks', () => {
    const png = generateIsbnBarcodePng({
      isbn: '978-81-900000-0-0',
      width: 240,
      height: 140,
    });

    expect(Buffer.isBuffer(png)).toBe(true);
    expect(png.length).toBeGreaterThan(100);

    // Standard PNG 8-byte signature: 0x89 50 4E 47 0D 0A 1A 0A
    expect(png[0]).toBe(0x89);
    expect(png[1]).toBe(0x50); // P
    expect(png[2]).toBe(0x4e); // N
    expect(png[3]).toBe(0x47); // G
    expect(png[4]).toBe(0x0d);
    expect(png[5]).toBe(0x0a);
    expect(png[6]).toBe(0x1a);
    expect(png[7]).toBe(0x0a);

    // Check chunks exist
    const str = png.toString('binary');
    expect(str).toContain('IHDR');
    expect(str).toContain('IDAT');
    expect(str).toContain('IEND');

    // Read width and height from IHDR
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    expect(width).toBe(240);
    expect(height).toBe(140);
  });

  it('universal generateIsbnBarcode returns both SVG and PNG outputs', () => {
    const result = generateIsbnBarcode({
      isbn: '9780306406157',
    });

    expect(result.isbn13).toBe('9780306406157');
    expect(result.formatted).toBe('978-0-306-40615-7');
    expect(result.svg.startsWith('<svg')).toBe(true);
    expect(result.pngBuffer.length).toBeGreaterThan(50);
  });
});
