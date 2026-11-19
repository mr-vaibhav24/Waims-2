import zlib from 'node:zlib';

/**
 * L-code: Left-hand odd parity (7 bits)
 */
const L_CODES: readonly string[] = [
  '0001101', // 0
  '0011001', // 1
  '0010011', // 2
  '0111101', // 3
  '0100011', // 4
  '0110001', // 5
  '0101111', // 6
  '0111011', // 7
  '0110111', // 8
  '0001011', // 9
];

/**
 * G-code: Left-hand even parity (7 bits)
 */
const G_CODES: readonly string[] = [
  '0100111', // 0
  '0110011', // 1
  '0011011', // 2
  '0100001', // 3
  '0011101', // 4
  '0111001', // 5
  '0000101', // 6
  '0010001', // 7
  '0001001', // 8
  '0010111', // 9
];

/**
 * R-code: Right-hand even parity (7 bits)
 */
const R_CODES: readonly string[] = [
  '1110010', // 0
  '1100110', // 1
  '1101100', // 2
  '1000010', // 3
  '1011100', // 4
  '1001110', // 5
  '1010000', // 6
  '1000100', // 7
  '1001000', // 8
  '1110100', // 9
];

/**
 * Parity pattern for the first 6 left-hand digits, keyed by the 1st digit.
 */
const PARITY_PATTERNS: readonly (readonly ('L' | 'G')[])[] = [
  ['L', 'L', 'L', 'L', 'L', 'L'], // 0
  ['L', 'L', 'G', 'L', 'G', 'G'], // 1
  ['L', 'L', 'G', 'G', 'L', 'G'], // 2
  ['L', 'L', 'G', 'G', 'G', 'L'], // 3
  ['L', 'G', 'L', 'L', 'G', 'G'], // 4
  ['L', 'G', 'G', 'L', 'L', 'G'], // 5
  ['L', 'G', 'G', 'G', 'L', 'L'], // 6
  ['L', 'G', 'L', 'G', 'L', 'G'], // 7
  ['L', 'G', 'L', 'G', 'G', 'L'], // 8
  ['L', 'G', 'G', 'L', 'G', 'L'], // 9
];

export interface IsbnNormalizationResult {
  raw: string;
  isbn13: string;
  formatted: string;
  isValid: boolean;
  error?: string;
}

export interface BarcodeRenderOptions {
  isbn: string;
  width?: number; // Target width in pixels (SVG viewport or PNG raster), default: 240
  height?: number; // Target height in pixels, default: 140
  includeText?: boolean; // Human readable text (top ISBN + bottom digits), default: true
  backgroundColor?: string; // default: '#ffffff'
  barColor?: string; // default: '#000000'
  textColor?: string; // default: '#000000'
  quietZoneModules?: number; // default: 9
}

export interface GeneratedBarcode {
  isbn13: string;
  formatted: string;
  svg: string;
  pngBuffer: Buffer;
  width: number;
  height: number;
}

/**
 * Computes standard GS1 / EAN-13 check digit for the first 12 digits.
 */
export function calculateEan13CheckDigit(digits12: string): number {
  if (!/^\d{12}$/.test(digits12)) {
    throw new Error('EAN-13 check digit calculation requires exactly 12 digits.');
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = parseInt(digits12[i], 10);
    sum += i % 2 === 0 ? d * 1 : d * 3;
  }
  return (10 - (sum % 10)) % 10;
}

/**
 * Normalizes and validates an ISBN string (accepts ISBN-10 or ISBN-13 with or without hyphens).
 */
export function normalizeIsbn(input: string): IsbnNormalizationResult {
  const raw = String(input ?? '').trim();
  const clean = raw.replace(/[-\s]/g, '');

  // ISBN-10 conversion
  if (/^\d{9}[\dX]$/i.test(clean)) {
    // Verify ISBN-10 check digit
    let sum10 = 0;
    for (let i = 0; i < 9; i++) {
      sum10 += parseInt(clean[i], 10) * (10 - i);
    }
    const lastChar = clean[9].toUpperCase();
    sum10 += lastChar === 'X' ? 10 : parseInt(lastChar, 10);
    if (sum10 % 11 !== 0) {
      return { raw, isbn13: '', formatted: '', isValid: false, error: 'Invalid ISBN-10 check digit.' };
    }

    const digits12 = `978${clean.slice(0, 9)}`;
    const check13 = calculateEan13CheckDigit(digits12);
    const isbn13 = `${digits12}${check13}`;
    const formatted = `${isbn13.slice(0, 3)}-${isbn13.slice(3, 4)}-${isbn13.slice(4, 7)}-${isbn13.slice(7, 12)}-${isbn13.slice(12)}`;
    return { raw, isbn13, formatted, isValid: true };
  }

  // ISBN-13 validation
  if (/^\d{13}$/.test(clean)) {
    const digits12 = clean.slice(0, 12);
    const expectedCheck = calculateEan13CheckDigit(digits12);
    const actualCheck = parseInt(clean[12], 10);

    if (expectedCheck !== actualCheck) {
      return {
        raw,
        isbn13: clean,
        formatted: '',
        isValid: false,
        error: `Invalid ISBN-13 check digit: expected ${expectedCheck}, got ${actualCheck}.`,
      };
    }

    const formatted = raw.includes('-')
      ? raw
      : `${clean.slice(0, 3)}-${clean.slice(3, 4)}-${clean.slice(4, 7)}-${clean.slice(7, 12)}-${clean.slice(12)}`;
    return { raw, isbn13: clean, formatted, isValid: true };
  }

  return {
    raw,
    isbn13: '',
    formatted: '',
    isValid: false,
    error: 'ISBN must be 10 or 13 digits (digits and hyphens only).',
  };
}

export interface BarcodeBitModule {
  isBar: boolean;
  isGuard: boolean;
}

/**
 * Encodes the 13 digits into an array of 95 barcode modules with guard tags.
 */
export function encodeEan13Modules(isbn13: string): BarcodeBitModule[] {
  if (!/^\d{13}$/.test(isbn13)) {
    throw new Error('EAN-13 encoding requires exactly 13 digits.');
  }

  const d1 = parseInt(isbn13[0], 10);
  const parity = PARITY_PATTERNS[d1];
  const modules: BarcodeBitModule[] = [];

  // Start guard pattern: 101
  modules.push({ isBar: true, isGuard: true });
  modules.push({ isBar: false, isGuard: true });
  modules.push({ isBar: true, isGuard: true });

  // Left 6 digits (d2 to d7)
  for (let i = 0; i < 6; i++) {
    const digit = parseInt(isbn13[i + 1], 10);
    const code = parity[i] === 'L' ? L_CODES[digit] : G_CODES[digit];
    for (const bit of code) {
      modules.push({ isBar: bit === '1', isGuard: false });
    }
  }

  // Center guard pattern: 01010
  modules.push({ isBar: false, isGuard: true });
  modules.push({ isBar: true, isGuard: true });
  modules.push({ isBar: false, isGuard: true });
  modules.push({ isBar: true, isGuard: true });
  modules.push({ isBar: false, isGuard: true });

  // Right 6 digits (d8 to d13)
  for (let i = 0; i < 6; i++) {
    const digit = parseInt(isbn13[i + 7], 10);
    const code = R_CODES[digit];
    for (const bit of code) {
      modules.push({ isBar: bit === '1', isGuard: false });
    }
  }

  // End guard pattern: 101
  modules.push({ isBar: true, isGuard: true });
  modules.push({ isBar: false, isGuard: true });
  modules.push({ isBar: true, isGuard: true });

  return modules; // Exactly 95 modules
}

/**
 * Generates an SVG vector barcode for the given ISBN.
 */
export function generateIsbnBarcodeSvg(options: BarcodeRenderOptions): string {
  const norm = normalizeIsbn(options.isbn);
  if (!norm.isValid) {
    throw new Error(norm.error || 'Invalid ISBN.');
  }

  const width = options.width ?? 240;
  const height = options.height ?? 140;
  const includeText = options.includeText ?? true;
  const bgColor = options.backgroundColor ?? '#ffffff';
  const barColor = options.barColor ?? '#000000';
  const textColor = options.textColor ?? '#000000';
  const quietZoneModules = Math.max(7, options.quietZoneModules ?? 9);

  const modules = encodeEan13Modules(norm.isbn13);
  const totalModules = quietZoneModules * 2 + modules.length; // e.g. 18 + 95 = 113 modules
  const moduleWidth = width / totalModules;

  // Vertical layout
  const topTextHeight = includeText ? height * 0.16 : 0;
  const bottomTextHeight = includeText ? height * 0.22 : 0;
  const barHeight = height - topTextHeight - bottomTextHeight;
  const guardExtraHeight = includeText ? bottomTextHeight * 0.45 : 0;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n`;
  svg += `  <rect width="${width}" height="${height}" fill="${bgColor}" />\n`;

  // Top human-readable text (e.g. "ISBN 978-81-900000-0-1")
  if (includeText) {
    const topFontSize = Math.round(height * 0.10);
    svg += `  <text x="${width / 2}" y="${topTextHeight * 0.78}" font-family="monospace, monospace" font-size="${topFontSize}" font-weight="bold" fill="${textColor}" text-anchor="middle">ISBN ${norm.formatted}</text>\n`;
  }

  // Barcode bars
  const startX = quietZoneModules * moduleWidth;
  for (let i = 0; i < modules.length; i++) {
    const m = modules[i];
    if (m.isBar) {
      const x = Number((startX + i * moduleWidth).toFixed(2));
      const y = Number(topTextHeight.toFixed(2));
      const w = Number(moduleWidth.toFixed(2));
      const h = Number((barHeight + (m.isGuard ? guardExtraHeight : 0)).toFixed(2));
      svg += `  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${barColor}" />\n`;
    }
  }

  // Bottom human-readable digits (1st digit in quiet zone, 6 left, 6 right)
  if (includeText) {
    const bottomFontSize = Math.round(height * 0.12);
    const bottomY = height - bottomTextHeight * 0.25;

    // 1st digit on the far left quiet zone
    const d1 = norm.isbn13[0];
    svg += `  <text x="${startX * 0.5}" y="${bottomY}" font-family="monospace, monospace" font-size="${bottomFontSize}" font-weight="bold" fill="${textColor}" text-anchor="middle">${d1}</text>\n`;

    // Left group (digits 2 to 7) centered under left bars
    const leftGroupCenter = startX + (3 + 21) * moduleWidth;
    const leftText = norm.isbn13.slice(1, 7).split('').join(' ');
    svg += `  <text x="${Number(leftGroupCenter.toFixed(2))}" y="${bottomY}" font-family="monospace, monospace" font-size="${bottomFontSize}" font-weight="bold" fill="${textColor}" text-anchor="middle">${leftText}</text>\n`;

    // Right group (digits 8 to 13) centered under right bars
    const rightGroupCenter = startX + (3 + 42 + 5 + 21) * moduleWidth;
    const rightText = norm.isbn13.slice(7, 13).split('').join(' ');
    svg += `  <text x="${Number(rightGroupCenter.toFixed(2))}" y="${bottomY}" font-family="monospace, monospace" font-size="${bottomFontSize}" font-weight="bold" fill="${textColor}" text-anchor="middle">${rightText}</text>\n`;
  }

  svg += `</svg>`;
  return svg;
}

function computeCrc32(buf: Buffer): number {
  if (typeof (zlib as any).crc32 === 'function') {
    return (zlib as any).crc32(buf);
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const toCrc = Buffer.concat([typeBuf, data]);
  const crc = computeCrc32(toCrc);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Generates a standard raster PNG image Buffer (RGB 24-bit) for the ISBN barcode.
 */
export function generateIsbnBarcodePng(options: BarcodeRenderOptions): Buffer {
  const norm = normalizeIsbn(options.isbn);
  if (!norm.isValid) {
    throw new Error(norm.error || 'Invalid ISBN.');
  }

  const width = Math.max(120, options.width ?? 240);
  const height = Math.max(60, options.height ?? 140);
  const quietZoneModules = Math.max(7, options.quietZoneModules ?? 9);

  const modules = encodeEan13Modules(norm.isbn13);
  const totalModules = quietZoneModules * 2 + modules.length;

  // Build 1D module array with quiet zones
  const fullRow: BarcodeBitModule[] = [];
  for (let i = 0; i < quietZoneModules; i++) fullRow.push({ isBar: false, isGuard: false });
  for (const m of modules) fullRow.push(m);
  for (let i = 0; i < quietZoneModules; i++) fullRow.push({ isBar: false, isGuard: false });

  // Vertical parameters
  const topPad = Math.floor(height * 0.12);
  const barBottom = Math.floor(height * 0.85);
  const guardBottom = Math.floor(height * 0.94);

  // Generate raw RGB scanlines: (1 byte filter (0) + width * 3 bytes) * height
  const rowStride = 1 + width * 3;
  const rawData = Buffer.alloc(rowStride * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowStride;
    rawData[rowOffset] = 0; // Filter: 0 (None)

    for (let x = 0; x < width; x++) {
      const moduleIdx = Math.min(totalModules - 1, Math.floor((x / width) * totalModules));
      const mod = fullRow[moduleIdx];

      let isBlack = false;
      if (mod.isBar) {
        if (y >= topPad && (y < barBottom || (mod.isGuard && y < guardBottom))) {
          isBlack = true;
        }
      }

      const pixelOffset = rowOffset + 1 + x * 3;
      if (isBlack) {
        rawData[pixelOffset] = 0;
        rawData[pixelOffset + 1] = 0;
        rawData[pixelOffset + 2] = 0;
      } else {
        rawData[pixelOffset] = 255;
        rawData[pixelOffset + 1] = 255;
        rawData[pixelOffset + 2] = 255;
      }
    }
  }

  // PNG Signature
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR chunk: 13 bytes
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // Bit depth: 8
  ihdrData[9] = 2; // Color type: 2 (RGB)
  ihdrData[10] = 0; // Compression method: 0
  ihdrData[11] = 0; // Filter method: 0
  ihdrData[12] = 0; // Interlace method: 0
  const ihdrChunk = makePngChunk('IHDR', ihdrData);

  // IDAT chunk: deflated pixel data
  const compressedData = zlib.deflateSync(rawData);
  const idatChunk = makePngChunk('IDAT', compressedData);

  // IEND chunk: 0 bytes data
  const iendChunk = makePngChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([pngSig, ihdrChunk, idatChunk, iendChunk]);
}

/**
 * Universal ISBN Barcode generator function returning both SVG and PNG outputs.
 */
export function generateIsbnBarcode(options: BarcodeRenderOptions): GeneratedBarcode {
  const norm = normalizeIsbn(options.isbn);
  if (!norm.isValid) {
    throw new Error(norm.error || 'Invalid ISBN.');
  }

  const width = options.width ?? 240;
  const height = options.height ?? 140;
  const svg = generateIsbnBarcodeSvg(options);
  const pngBuffer = generateIsbnBarcodePng(options);

  return {
    isbn13: norm.isbn13,
    formatted: norm.formatted,
    svg,
    pngBuffer,
    width,
    height,
  };
}
