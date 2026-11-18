import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultManuscriptUploadStore,
  detectIsbnsInText,
  isValidIsbn10,
  isValidIsbn13,
  splitTextIntoChapters,
} from './engine';

describe('P2-T28 Manuscript Upload, ISBN Detection, OCR & Originality Declaration', () => {
  beforeEach(() => {
    defaultManuscriptUploadStore.clear();
  });

  it('validates real ISBN-10 / ISBN-13 checksums and detects already-published flags in front matter', () => {
    expect(isValidIsbn13('9780306406157')).toBe(true);
    expect(isValidIsbn13('9780306406158')).toBe(false);
    expect(isValidIsbn10('0306406152')).toBe(true);
    expect(isValidIsbn10('0306406153')).toBe(false);

    const found = detectIsbnsInText(
      'Copyright 2024. ISBN-13: 978-0-306-40615-7. Old ISBN: 0-306-40615-2. Fake ISBN 978-0-306-40615-8.'
    );
    expect(found).toHaveLength(2);
    expect(found.map((x) => x.normalized)).toEqual(['9780306406157', '0306406152']);
  });

  it('splits English & Hindi chapter headings, rejects spoofed magic bytes, runs OCR callback on scanned PDF, and enforces declaration on review request', async () => {
    const chapters = splitTextIntoChapters(
      'Preface note.\n\nChapter 1: Foundations\nIntro text here.\n\nअध्याय 2: विस्तार\nहिंदी पाठ यहाँ है।',
      'Untitled'
    );
    expect(chapters).toHaveLength(3);
    expect(chapters[1].title).toContain('Chapter 1');
    expect(chapters[2].title).toContain('अध्याय 2');

    // Spoofed .docx without ZIP magic -> 400 INVALID_MANUSCRIPT_FILE
    await expect(
      defaultManuscriptUploadStore.uploadManuscript(
        {
          filename: 'fake.docx',
          contentBase64: Buffer.from('NOT A ZIP FILE').toString('base64'),
        },
        { id: 'author-1', name: 'Author One' }
      )
    ).rejects.toMatchObject({ code: 'INVALID_MANUSCRIPT_FILE', status: 400 });

    // Valid PDF header with scanned content + OCR runner
    const scannedPdf = Buffer.from('%PDF-1.7\n%binary-scan\n%%EOF');
    const uploaded = await defaultManuscriptUploadStore.uploadManuscript(
      {
        filename: 'my-book.pdf',
        contentBase64: scannedPdf.toString('base64'),
        language: 'hi',
        requireOcrIfScanned: true,
      },
      { id: 'author-1', name: 'Author One' },
      async () => 'Chapter 1: Quantum India\nOriginal unpublished academic manuscript with rich research data.'
    );
    expect(uploaded.ocrApplied).toBe(true);
    expect(uploaded.status).toBe('converted');
    expect(uploaded.hasAlreadyPublishedFlag).toBe(false);
    expect(uploaded.chapters).toHaveLength(1);

    // Scanned PDF with requireOcrIfScanned=true and no OCR runner -> fails closed 503
    await expect(
      defaultManuscriptUploadStore.uploadManuscript(
        {
          filename: 'scan-only.pdf',
          contentBase64: scannedPdf.toString('base64'),
          requireOcrIfScanned: true,
        },
        { id: 'author-1', name: 'Author One' }
      )
    ).rejects.toMatchObject({ code: 'OCR_UNAVAILABLE', status: 503 });

    // Request review records declaration + similarity check
    const submitted = await defaultManuscriptUploadStore.requestReview(
      uploaded.id,
      { declarationAccepted: true },
      { id: 'author-1', name: 'Author One', role: 'author', ipAddress: '127.0.0.1' }
    );
    expect(submitted.status).toBe('submitted_for_review');
    expect(submitted.declaration?.declaredBy).toBe('author-1');
    expect(submitted.similarityCheck.status).toBe('completed');
  });
});
