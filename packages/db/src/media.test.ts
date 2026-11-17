import { describe, it, expect } from 'vitest';
import {
  sniffMimeType,
  scanFileForMalware,
  resolveBucket,
  generateSignedUploadUrl,
  generateSignedDownloadUrl,
  computeVariantPaths
} from './media';
import { UserContext } from '@waims/types';

describe('P2-T06 Media Uploads & Asset Pipeline', () => {
  describe('Magic Byte Sniffing & File Validation', () => {
    it('accurately identifies JPEG, PNG, WebP, PDF, and ZIP magic bytes', () => {
      // JPEG: FF D8 FF
      const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      expect(sniffMimeType(jpegBuf)).toBe('image/jpeg');

      // PNG: 89 50 4E 47 0D 0A 1A 0A
      const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      expect(sniffMimeType(pngBuf)).toBe('image/png');

      // PDF: %PDF
      const pdfBuf = Buffer.from('%PDF-1.7 academic manuscript');
      expect(sniffMimeType(pdfBuf)).toBe('application/pdf');

      // ZIP / EPUB: PK..
      const zipBuf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
      expect(sniffMimeType(zipBuf)).toBe('application/zip');
    });

    it('returns null for unrecognized or truncated files', () => {
      expect(sniffMimeType(Buffer.from([0x00, 0x01]))).toBeNull();
      expect(sniffMimeType(Buffer.from('plain random text'))).toBeNull();
    });
  });

  describe('Malware Scanner (ClamAV & EICAR & Executable Guard)', () => {
    it('detects and rejects EICAR antivirus test file string', () => {
      const eicarContent = Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*');
      const scan = scanFileForMalware(eicarContent);

      expect(scan.isClean).toBe(false);
      expect(scan.virusDetected).toBe('Eicar-Test-Signature');
    });

    it('detects and rejects Windows PE executable masquerading as an image', () => {
      // MZ header: 4D 5A
      const exeMasquerade = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
      const scan = scanFileForMalware(exeMasquerade);

      expect(scan.isClean).toBe(false);
      expect(scan.virusDetected).toContain('Executable.Masquerade');
    });

    it('passes clean image and manuscript buffers', () => {
      const cleanPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      const scan = scanFileForMalware(cleanPng);

      expect(scan.isClean).toBe(true);
      expect(scan.virusDetected).toBeUndefined();
    });
  });

  describe('Public vs Private Bucket Routing & Signed URLs', () => {
    it('routes covers and photos to public bucket, manuscripts to private bucket', () => {
      expect(resolveBucket('cover')).toBe('public');
      expect(resolveBucket('author_photo')).toBe('public');
      expect(resolveBucket('press_asset')).toBe('public');
      expect(resolveBucket('manuscript')).toBe('private');
      expect(resolveBucket('review_attachment')).toBe('private');
    });

    it('generates signed upload URL with HMAC expiration token', () => {
      const res = generateSignedUploadUrl(
        {
          fileName: 'book_cover.jpg',
          fileSizeBytes: 2048576,
          mimeType: 'image/jpeg',
          category: 'cover',
          bookId: '11111111-1111-1111-1111-111111111111'
        },
        'user-author-123'
      );

      expect(res.bucket).toBe('public');
      expect(res.uploadUrl).toContain('/upload?key=public%2Fcover%2F');
      expect(res.uploadUrl).toContain('&sig=');
      expect(res.fileKey).toContain('public/cover/11111111-1111-1111-1111-111111111111/');
    });

    it('allows public file downloads freely, but restricts private drafts to authorized users', () => {
      // Public file
      const pubRes = generateSignedDownloadUrl('public/cover/book-1/cover.jpg', null);
      expect(pubRes.bucket).toBe('public');
      expect(pubRes.downloadUrl).toContain('/public/cover/book-1/cover.jpg');

      // Private manuscript by Author
      const authorUser: UserContext = { id: 'author-alice', role: 'author' };
      const privRes = generateSignedDownloadUrl(
        'private/manuscript/book-1/chapter1.pdf',
        authorUser,
        { authorId: 'author-alice', status: 'draft' }
      );
      expect(privRes.bucket).toBe('private');
      expect(privRes.downloadUrl).toContain('&sig=');

      // Unauthorized reader attempting IDOR on private draft
      const readerUser: UserContext = { id: 'reader-bob', role: 'reader' };
      expect(() => {
        generateSignedDownloadUrl(
          'private/manuscript/book-1/chapter1.pdf',
          readerUser,
          { authorId: 'author-alice', status: 'draft' }
        );
      }).toThrow('Forbidden: Unauthorized to access private publication files');
    });
  });

  describe('Image Variant Dimensions (WebP / AVIF)', () => {
    it('computes variant keys for thumb, medium, and hero sizes', () => {
      const variants = computeVariantPaths('public/cover/book-1/cover.jpg');
      expect(variants.length).toBe(3);
      expect(variants[0].key).toBe('public/cover/book-1/cover_thumb.webp');
      expect(variants[1].key).toBe('public/cover/book-1/cover_med.webp');
      expect(variants[2].key).toBe('public/cover/book-1/cover_hero.avif');
    });
  });
});
