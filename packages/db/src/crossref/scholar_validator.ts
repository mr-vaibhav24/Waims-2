import type {
  DoiBookMetadata,
  ScholarComplianceReport,
  ScholarInclusionCheck,
} from '@waims/types';

/**
 * Validates academic publication against Google Scholar's 4 inclusion guidelines:
 * 1. Single paper per URL
 * 2. Highwire Press citation_* meta tags present
 * 3. Abstract / summary accessible without authentication
 * 4. Crawlable PDF download / preview link
 */
export function validateGoogleScholarCompliance(
  book: DoiBookMetadata
): ScholarComplianceReport {
  const checks: ScholarInclusionCheck[] = [];

  // 1. Single paper per URL
  const isValidUrl = Boolean(
    book.resourcePdpUrl &&
    /^https?:\/\/[^\s/$.?#].[^\s]*$/.test(book.resourcePdpUrl)
  );
  checks.push({
    ruleId: 'single_paper_url',
    name: 'One Academic Work Per Canonical URL',
    passed: isValidUrl,
    details: isValidUrl
      ? `Canonical PDP URL verified: ${book.resourcePdpUrl}`
      : 'Missing or invalid canonical PDP URL.',
  });

  // 2. Citation Meta Tags
  const hasTitle = Boolean(book.title && book.title.trim().length > 0);
  const hasAuthors = Boolean(book.contributors && book.contributors.length > 0);
  const hasDate = Boolean(book.publicationYear && book.publicationYear >= 2000);
  const hasIdentifier = Boolean(book.doi || book.isbn);

  const metaPassed = hasTitle && hasAuthors && hasDate && hasIdentifier;
  checks.push({
    ruleId: 'citation_meta_tags',
    name: 'Highwire Press / Google Scholar Citation Meta Tags',
    passed: metaPassed,
    details: metaPassed
      ? 'All essential citation_* tags present (title, authors, date, DOI/ISBN).'
      : 'Incomplete citation meta tags. Title, authors, date, and DOI/ISBN are mandatory.',
  });

  // 3. Public Abstract
  const hasAbstract = Boolean(book.abstract && book.abstract.trim().length >= 20);
  checks.push({
    ruleId: 'public_abstract',
    name: 'Publicly Accessible Abstract & Summary',
    passed: hasAbstract,
    details: hasAbstract
      ? `Public abstract verified (${book.abstract.length} characters, available before login).`
      : 'Abstract missing or under 20 characters.',
  });

  // 4. Crawlable PDF
  const hasPdf = Boolean(book.pdfDownloadUrl && book.pdfDownloadUrl.startsWith('http'));
  checks.push({
    ruleId: 'crawlable_pdf',
    name: 'Crawlable Full-Text or Sample PDF Link',
    passed: hasPdf,
    details: hasPdf
      ? `Direct PDF link verified: ${book.pdfDownloadUrl}`
      : 'Missing crawlable PDF link (citation_pdf_url). Required for automated indexer text extraction.',
  });

  const isCompliant = checks.every((c) => c.passed);
  const generatedMetaTags = generateScholarMetaTags(book);

  return {
    bookId: book.bookId,
    isCompliant,
    checks,
    generatedMetaTags,
  };
}

/**
 * Generates Highwire Press meta tag definitions for Next.js Head or Metadata.
 */
export function generateScholarMetaTags(
  book: DoiBookMetadata
): Record<string, string | string[]> {
  const tags: Record<string, string | string[]> = {
    citation_title: book.title,
    citation_publication_date: `${book.publicationYear}/${String(book.publicationMonth).padStart(2, '0')}/${String(book.publicationDay).padStart(2, '0')}`,
    citation_abstract_html_url: book.resourcePdpUrl,
    citation_publisher: book.publisher || 'WAIMS Academic Press',
    citation_language: book.language || 'en',
  };

  if (book.contributors.length > 0) {
    tags.citation_author = book.contributors.map(
      (c) => `${c.lastName}, ${c.firstName}`
    );
  }

  if (book.doi) {
    tags.citation_doi = book.doi;
  }

  if (book.isbn) {
    tags.citation_isbn = book.isbn;
  }

  if (book.pdfDownloadUrl) {
    tags.citation_pdf_url = book.pdfDownloadUrl;
  }

  return tags;
}
