import crypto from 'node:crypto';
import {
  PresignedUploadRequest,
  PresignedUploadResponse,
  MediaBucket,
  UserContext,
  ResourceContext,
  can
} from '@waims/types';

// ==========================================
// 1. Magic Byte Sniffing & Validation
// ==========================================

export function sniffMimeType(buffer: Buffer): string | null {
  if (buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF .... WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  // PDF: %PDF (25 50 44 46)
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }

  // ZIP / EPUB / DOCX: PK.. (50 4B 03 04)
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return 'application/zip';
  }

  return null;
}

// ==========================================
// 2. Malware & Executable Scanner (ClamAV / EICAR / MZ)
// ==========================================

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

export function scanFileForMalware(buffer: Buffer): { isClean: boolean; virusDetected?: string } {
  // Check for executable binary headers (prevent uploaded .exe masquerading as .jpg)
  // MZ header for Windows PE executables: 4D 5A
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { isClean: false, virusDetected: 'Win32.Executable.Masquerade' };
  }

  // ELF header for Linux binaries: 7F 45 4C 46
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return { isClean: false, virusDetected: 'Linux.ELF.Binary.Masquerade' };
  }

  // EICAR Standard Antivirus Test Pattern
  const textContent = buffer.toString('utf-8', 0, Math.min(buffer.length, 4096));
  if (textContent.includes(EICAR_SIGNATURE)) {
    return { isClean: false, virusDetected: 'Eicar-Test-Signature' };
  }

  return { isClean: true };
}

// ==========================================
// 3. Storage & Signed URL Generator
// ==========================================

const SIGNING_SECRET = process.env.STORAGE_SIGNING_SECRET || 'dev_seaweedfs_s3_secret_2026';
const STORAGE_PUBLIC_URL = process.env.STORAGE_PUBLIC_URL || 'http://localhost:9000';

export function resolveBucket(category: string): MediaBucket {
  switch (category) {
    case 'cover':
    case 'author_photo':
    case 'press_asset':
      return 'public';
    case 'manuscript':
    case 'review_attachment':
    default:
      return 'private';
  }
}

export function generateSignedUploadUrl(
  req: PresignedUploadRequest,
  userId: string
): PresignedUploadResponse {
  const bucket = resolveBucket(req.category);
  const cleanName = req.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniqueId = crypto.randomBytes(8).toString('hex');
  const scopeId = req.bookId || userId;
  const fileKey = `${bucket}/${req.category}/${scopeId}/${uniqueId}_${cleanName}`;

  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
  const tokenPayload = `${fileKey}:${expiresAt.getTime()}`;
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(tokenPayload).digest('hex');

  const uploadUrl = `${STORAGE_PUBLIC_URL}/upload?key=${encodeURIComponent(fileKey)}&expires=${expiresAt.getTime()}&sig=${sig}`;

  return {
    uploadUrl,
    fileKey,
    bucket,
    expiresAt: expiresAt.toISOString()
  };
}

export function generateSignedDownloadUrl(
  fileKey: string,
  user?: UserContext | null,
  resource?: ResourceContext
): { downloadUrl: string; bucket: MediaBucket } {
  const isPrivate = fileKey.startsWith('private/');
  const bucket: MediaBucket = isPrivate ? 'private' : 'public';

  if (!isPrivate) {
    // Public files (book covers) are openly accessible
    return {
      downloadUrl: `${STORAGE_PUBLIC_URL}/${fileKey}`,
      bucket
    };
  }

  // Private file access gatekeeping (OWASP A01)
  if (!user || !can(user, 'publication.read.draft', resource)) {
    throw new Error('Forbidden: Unauthorized to access private publication files');
  }

  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 mins
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${fileKey}:${expiresAt}`)
    .digest('hex');

  const downloadUrl = `${STORAGE_PUBLIC_URL}/${fileKey}?expires=${expiresAt}&sig=${sig}`;

  return { downloadUrl, bucket };
}

// ==========================================
// 4. Image Variants (WebP/AVIF Dimensions)
// ==========================================

export interface ImageVariantInfo {
  variant: 'thumb' | 'medium' | 'hero' | 'original';
  width: number;
  height: number;
  format: 'webp' | 'avif' | 'jpeg';
  suffix: string;
}

export const IMAGE_VARIANTS: ImageVariantInfo[] = [
  { variant: 'thumb', width: 150, height: 225, format: 'webp', suffix: '_thumb.webp' },
  { variant: 'medium', width: 400, height: 600, format: 'webp', suffix: '_med.webp' },
  { variant: 'hero', width: 800, height: 1200, format: 'avif', suffix: '_hero.avif' }
];

export function computeVariantPaths(originalKey: string): Array<{ variant: string; key: string }> {
  const baseKey = originalKey.substring(0, originalKey.lastIndexOf('.'));
  return IMAGE_VARIANTS.map(v => ({
    variant: v.variant,
    key: `${baseKey}${v.suffix}`
  }));
}
