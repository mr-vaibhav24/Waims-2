import { normalizeIsbn } from '../barcode/ean13';
import { defaultPublicCatalogRepository } from '../public-api/catalog-repository';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';
import { defaultAcceptanceCertificateStore } from '../acceptance-certificate/engine';
import { defaultPublishingAgreementStore } from '../publishing-agreement/engine';
import { logAuditEvent } from '../audit';
import { DOI_REGEX, type AssignIdentifiersResponse } from '@waims/types';

export class AssignIdentifiersError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'AssignIdentifiersError';
    this.code = code;
    this.status = status;
  }
}

export interface AssignIdentifiersParams {
  bookId: string;
  submissionId?: string;
  isbn?: string;
  doi?: string;
  actor: { id: string; role: string };
}

export async function assignBookIdentifiers(
  params: AssignIdentifiersParams
): Promise<AssignIdentifiersResponse> {
  const { bookId, submissionId, isbn, doi, actor } = params;

  if (!isbn && !doi) {
    throw new AssignIdentifiersError(
      'MISSING_IDENTIFIER',
      'At least one identifier (ISBN or DOI) must be provided',
      400
    );
  }

  let formattedIsbn: string | undefined;
  let isbn13: string | undefined;

  if (isbn) {
    const norm = normalizeIsbn(isbn);
    if (!norm.isValid) {
      throw new AssignIdentifiersError(
        'INVALID_ISBN',
        norm.error || 'Invalid ISBN checksum',
        400
      );
    }
    formattedIsbn = norm.formatted;
    isbn13 = norm.isbn13;
  }

  if (doi) {
    if (!DOI_REGEX.test(doi.trim())) {
      throw new AssignIdentifiersError(
        'INVALID_DOI',
        'Invalid DOI format. Expected format: 10.xxxx/...',
        400
      );
    }
  }

  const updatedStores: string[] = [];

  // 1. Update Public Catalog Repository
  const catPub = defaultPublicCatalogRepository.updateBookIdentifiers(bookId, {
    isbn: formattedIsbn,
    doi: doi?.trim(),
  });
  if (catPub) {
    updatedStores.push('catalog');
  }

  // 2. Update Downloads & Print Store
  const dlBook = defaultDownloadsPrintStore.updateBookIdentifiers(bookId, {
    isbn: formattedIsbn,
    doi: doi?.trim(),
  });
  if (dlBook) {
    updatedStores.push('downloads');
  }

  // 3. Update Acceptance Certificate Store
  const targetSubId = submissionId || bookId;
  const cert = defaultAcceptanceCertificateStore.updateIdentifiers(targetSubId, {
    isbn: formattedIsbn,
    doi: doi?.trim(),
  });
  if (cert) {
    updatedStores.push('certificate');
  }

  // 4. Update Publishing Agreement Order Store
  const order = defaultPublishingAgreementStore.updateOrderIdentifiers(targetSubId, {
    isbn: formattedIsbn,
    doi: doi?.trim(),
  });
  if (order) {
    updatedStores.push('publishing_order');
  }

  // Log Audit Event
  await logAuditEvent({
    userId: actor.id,
    action: 'isbn_doi_assigned',
    resourceType: 'publication',
    resourceId: bookId,
    details: {
      isbn: formattedIsbn,
      isbn13,
      doi: doi?.trim(),
      submissionId,
      updatedStores,
    },
  });

  return {
    success: true,
    bookId,
    submissionId,
    isbn: formattedIsbn,
    isbn13,
    doi: doi?.trim(),
    updatedStores,
  };
}
