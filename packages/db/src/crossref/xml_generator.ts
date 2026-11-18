import type { DoiBookMetadata } from '@waims/types';

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates Crossref Schema 5.3.1 conformant XML deposit document for books and chapters.
 */
export function generateCrossrefDepositXml(
  book: DoiBookMetadata,
  options: {
    batchId?: string;
    depositorName?: string;
    depositorEmail?: string;
    timestamp?: number;
  } = {}
): { xml: string; batchId: string } {
  const timestamp = options.timestamp || Date.now();
  const batchId = options.batchId || `waims_batch_${book.bookId}_${timestamp}`;
  const depositorName = options.depositorName || 'WAIMS Automation Engine';
  const depositorEmail = options.depositorEmail || 'doi-admin@waims.org';

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<doi_batch version="5.3.1"
  xmlns="http://www.crossref.org/schema/5.3.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.crossref.org/schema/5.3.1 http://www.crossref.org/schemas/crossref5.3.1.xsd">
  <head>
    <doi_batch_id>${escapeXml(batchId)}</doi_batch_id>
    <timestamp>${timestamp}</timestamp>
    <depositor>
      <depositor_name>${escapeXml(depositorName)}</depositor_name>
      <email_address>${escapeXml(depositorEmail)}</email_address>
    </depositor>
    <registrant>${escapeXml(book.publisher || 'WAIMS Academic Press')}</registrant>
  </head>
  <body>
    <book book_type="monograph">
      <book_metadata language="${book.language || 'en'}">
        <contributors>
`;

  // Contributors
  for (const c of book.contributors) {
    xml += `          <person_name sequence="${c.sequence}" contributor_role="${c.role}">
            <given_name>${escapeXml(c.firstName)}</given_name>
            <surname>${escapeXml(c.lastName)}</surname>
`;
    if (c.orcid) {
      xml += `            <ORCID>${escapeXml(c.orcid)}</ORCID>\n`;
    }
    if (c.affiliation) {
      xml += `            <affiliations>
              <institution>
                <institution_name>${escapeXml(c.affiliation)}</institution_name>
              </institution>
            </affiliations>\n`;
    }
    xml += `          </person_name>\n`;
  }

  xml += `        </contributors>
        <titles>
          <title>${escapeXml(book.title)}</title>
`;
  if (book.subtitle) {
    xml += `          <subtitle>${escapeXml(book.subtitle)}</subtitle>\n`;
  }
  xml += `        </titles>
        <publication_date>
          <month>${String(book.publicationMonth).padStart(2, '0')}</month>
          <day>${String(book.publicationDay).padStart(2, '0')}</day>
          <year>${book.publicationYear}</year>
        </publication_date>
`;

  if (book.isbn) {
    xml += `        <isbn>${escapeXml(book.isbn)}</isbn>\n`;
  }

  xml += `        <publisher>
          <publisher_name>${escapeXml(book.publisher)}</publisher_name>
        </publisher>
        <doi_data>
          <doi>${escapeXml(book.doi)}</doi>
          <resource>${escapeXml(book.resourcePdpUrl)}</resource>
        </doi_data>
      </book_metadata>
`;

  // Book Chapters (content_items)
  for (const ch of book.chapters) {
    xml += `      <content_item component_type="chapter" level_sequence_number="1">
        <contributors>
`;
    for (const c of ch.contributors) {
      xml += `          <person_name sequence="${c.sequence}" contributor_role="${c.role}">
            <given_name>${escapeXml(c.firstName)}</given_name>
            <surname>${escapeXml(c.lastName)}</surname>
          </person_name>\n`;
    }
    xml += `        </contributors>
        <titles>
          <title>${escapeXml(ch.title)}</title>
        </titles>
`;

    if (ch.firstPage) {
      xml += `        <pages>
          <first_page>${ch.firstPage}</first_page>
`;
      if (ch.lastPage) {
        xml += `          <last_page>${ch.lastPage}</last_page>\n`;
      }
      xml += `        </pages>\n`;
    }

    xml += `        <doi_data>
          <doi>${escapeXml(ch.doi)}</doi>
          <resource>${escapeXml(ch.resourcePdpUrl)}</resource>
        </doi_data>
      </content_item>
`;
  }

  xml += `    </book>
  </body>
</doi_batch>`;

  return { xml, batchId };
}
