import { describe, it, expect, beforeEach } from 'vitest';
import { assignBookIdentifiers, AssignIdentifiersError } from './engine';
import { defaultPublicCatalogRepository } from '../public-api/catalog-repository';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';
import { defaultAcceptanceCertificateStore } from '../acceptance-certificate/engine';
import { defaultPublishingAgreementStore } from '../publishing-agreement/engine';
import { defaultAuditStore } from '../audit';

describe('S13 / P2-T19-S3: ISBN / DOI Admin Assignment Engine', () => {
  const adminActor = { id: 'admin-001', role: 'admin' };
  const testBookId = 'pub-book-vedic-01';
  const testSubId = 'sub-vedic-01';

  beforeEach(async () => {
    // Seed test publication in catalog
    defaultPublicCatalogRepository.replaceDataset({
      publications: [
        {
          id: testBookId,
          type: 'book',
          title: 'Vedic Astronomy',
          subtitle: null,
          hindiTitle: null,
          description: 'A study of ancient texts',
          hindiDescription: null,
          slug: 'vedic-astronomy',
          bookType: 'individual',
          theme: 'Science',
          keywords: ['astronomy', 'history'],
          language: 'en',
          isbn: null,
          doi: null,
          pageCount: 220,
          coverUrl: null,
          status: 'published',
          authorId: 'author-101',
          publishedAt: new Date().toISOString(),
        },
      ],
    });

    // Seed test book in downloads-print store
    defaultDownloadsPrintStore.clear();
    defaultDownloadsPrintStore.registerBook({
      bookId: testBookId,
      slug: 'vedic-astronomy',
      ownerId: 'author-101',
      title: 'Vedic Astronomy',
      authorName: 'Dr. Aryabhata',
      allowDownload: true,
      isPaid: false,
      isbn: null,
      buyerOrdersByUserId: {},
      memberUserIds: [],
      chapters: [],
    });

    // Seed acceptance certificate
    defaultAcceptanceCertificateStore.clear();
    await defaultAcceptanceCertificateStore.issueOnApproval(
      {
        submissionId: testSubId,
        publicationId: testBookId,
        title: 'Vedic Astronomy',
        workType: 'book',
        authors: [{ name: 'Dr. Aryabhata', userId: 'author-101' }],
        approvingRole: 'senior_editor',
        peerReviewed: true,
      },
      adminActor
    );

    // Seed publishing agreement order
    defaultPublishingAgreementStore.clear();
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId: testSubId,
      publicationId: testBookId,
      title: 'Vedic Astronomy',
      authorId: 'author-101',
      approved: true,
    });
  });

  it('assigns valid ISBN-13 and DOI across catalog, downloads, certificate and order stores', async () => {
    const validIsbn13 = '978-0-306-40615-7';
    const validDoi = '10.60142/waims.vedic-01';

    const result = await assignBookIdentifiers({
      bookId: testBookId,
      submissionId: testSubId,
      isbn: validIsbn13,
      doi: validDoi,
      actor: adminActor,
    });

    expect(result.success).toBe(true);
    expect(result.isbn).toBe('978-0-306-40615-7');
    expect(result.isbn13).toBe('9780306406157');
    expect(result.doi).toBe('10.60142/waims.vedic-01');
    expect(result.updatedStores).toContain('catalog');
    expect(result.updatedStores).toContain('downloads');

    // 1. Check catalog
    const catItem = defaultPublicCatalogRepository.getCatalogItem(testBookId);
    expect(catItem?.isbn).toBe('978-0-306-40615-7');
    expect(catItem?.doi).toBe('10.60142/waims.vedic-01');

    // 2. Check downloads print
    const dlItem = defaultDownloadsPrintStore.getBook(testBookId);
    expect(dlItem?.isbn).toBe('978-0-306-40615-7');

    // 3. Check certificate
    const cert = defaultAcceptanceCertificateStore.getBySubmissionId(testSubId);
    expect(cert?.isbn).toBe('978-0-306-40615-7');
    expect(cert?.doi).toBe('10.60142/waims.vedic-01');

    // 4. Check audit log
    const logs = defaultAuditStore.query({ action: 'isbn_doi_assigned' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
  });

  it('validates and converts valid ISBN-10 to formatted ISBN-13', async () => {
    const validIsbn10 = '0-306-40615-2';
    const result = await assignBookIdentifiers({
      bookId: testBookId,
      isbn: validIsbn10,
      actor: adminActor,
    });

    expect(result.success).toBe(true);
    expect(result.isbn13).toBe('9780306406157');
    expect(result.isbn).toBe('978-0-306-40615-7');
  });

  it('rejects invalid ISBN checksum with 400 AssignIdentifiersError', async () => {
    const invalidIsbn = '978-0-306-40615-9'; // bad check digit
    await expect(
      assignBookIdentifiers({
        bookId: testBookId,
        isbn: invalidIsbn,
        actor: adminActor,
      })
    ).rejects.toThrowError(AssignIdentifiersError);
  });

  it('rejects invalid DOI format with 400 AssignIdentifiersError', async () => {
    const invalidDoi = 'invalid-doi/1234';
    await expect(
      assignBookIdentifiers({
        bookId: testBookId,
        doi: invalidDoi,
        actor: adminActor,
      })
    ).rejects.toThrowError(AssignIdentifiersError);
  });

  it('rejects request when neither ISBN nor DOI is provided', async () => {
    await expect(
      assignBookIdentifiers({
        bookId: testBookId,
        actor: adminActor,
      })
    ).rejects.toThrowError(AssignIdentifiersError);
  });
});
