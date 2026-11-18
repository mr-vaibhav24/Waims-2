import { describe, it, expect } from 'vitest';
import {
  generateCrossrefDepositXml,
  CrossrefDepositClient,
  validateGoogleScholarCompliance,
  generateScholarMetaTags,
} from './index';
import type { DoiBookMetadata } from '@waims/types';

describe('P7-T07 Crossref DOI Registration & Google Scholar Compliance', () => {
  const sampleBook: DoiBookMetadata = {
    bookId: 'book-vedic-astronomy-01',
    title: 'Foundations of Vedic Astronomy & Planetary Cycles',
    subtitle: 'Mathematical Principles of Surya Siddhanta',
    doi: '10.60142/waims.vedic-astronomy-01',
    resourcePdpUrl: 'https://waims.org/books/vedic-astronomy-01',
    isbn: '978-81-998877-0-1',
    publisher: 'WAIMS Academic Press',
    publicationYear: 2026,
    publicationMonth: 4,
    publicationDay: 15,
    language: 'en',
    abstract: 'This treatise presents mathematical foundations of ancient Indian astronomical computations, orbital parameters, and solar eclipse predictions codified in classical Sanskrit texts.',
    pdfDownloadUrl: 'https://waims.org/api/media/download?id=pdf-vedic-astronomy',
    contributors: [
      {
        firstName: 'K. S.',
        lastName: 'Somayaji',
        role: 'author',
        sequence: 'first',
        orcid: 'https://orcid.org/0000-0002-1825-0097',
        affiliation: 'National Institute of Advanced Vedic Sciences',
      },
      {
        firstName: 'Ananya',
        lastName: 'Roy',
        role: 'author',
        sequence: 'additional',
        affiliation: 'Centre for Classical Indian Astronomy',
      },
    ],
    chapters: [
      {
        chapterId: 'ch-01',
        chapterNumber: 1,
        title: 'Geocentric Geometry and Orbital Cycles',
        doi: '10.60142/waims.vedic-astronomy-01.ch01',
        resourcePdpUrl: 'https://waims.org/books/vedic-astronomy-01/chapters/1',
        firstPage: 1,
        lastPage: 34,
        contributors: [
          {
            firstName: 'K. S.',
            lastName: 'Somayaji',
            role: 'author',
            sequence: 'first',
          },
        ],
      },
      {
        chapterId: 'ch-02',
        chapterNumber: 2,
        title: 'Solar and Lunar Eclipses: Parallax & Shadow Limits',
        doi: '10.60142/waims.vedic-astronomy-01.ch02',
        resourcePdpUrl: 'https://waims.org/books/vedic-astronomy-01/chapters/2',
        firstPage: 35,
        lastPage: 78,
        contributors: [
          {
            firstName: 'Ananya',
            lastName: 'Roy',
            role: 'author',
            sequence: 'first',
          },
        ],
      },
    ],
  };

  describe('Crossref Schema 5.3.1 XML Generator (P7-T07-S2)', () => {
    it('generates valid Crossref 5.3.1 XML deposit document', () => {
      const { xml, batchId } = generateCrossrefDepositXml(sampleBook, {
        batchId: 'batch_test_101',
        depositorName: 'WAIMS Automation Engine',
        depositorEmail: 'doi-admin@waims.org',
        timestamp: 1774000000000,
      });

      expect(batchId).toBe('batch_test_101');
      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('<doi_batch version="5.3.1"');
      expect(xml).toContain('<doi_batch_id>batch_test_101</doi_batch_id>');
      expect(xml).toContain('<depositor_name>WAIMS Automation Engine</depositor_name>');
      expect(xml).toContain('<registrant>WAIMS Academic Press</registrant>');

      // Book metadata
      expect(xml).toContain('<book book_type="monograph">');
      expect(xml).toContain('<title>Foundations of Vedic Astronomy &amp; Planetary Cycles</title>');
      expect(xml).toContain('<subtitle>Mathematical Principles of Surya Siddhanta</subtitle>');
      expect(xml).toContain('<ORCID>https://orcid.org/0000-0002-1825-0097</ORCID>');
      expect(xml).toContain('<institution_name>National Institute of Advanced Vedic Sciences</institution_name>');
      expect(xml).toContain('<isbn>978-81-998877-0-1</isbn>');
      expect(xml).toContain('<doi>10.60142/waims.vedic-astronomy-01</doi>');
      expect(xml).toContain('<resource>https://waims.org/books/vedic-astronomy-01</resource>');

      // Chapter components
      expect(xml).toContain('<content_item component_type="chapter" level_sequence_number="1">');
      expect(xml).toContain('<title>Geocentric Geometry and Orbital Cycles</title>');
      expect(xml).toContain('<first_page>1</first_page>');
      expect(xml).toContain('<last_page>34</last_page>');
      expect(xml).toContain('<doi>10.60142/waims.vedic-astronomy-01.ch01</doi>');
    });

    it('safely escapes XML special characters in titles and affiliations', () => {
      const bookWithXmlChars: DoiBookMetadata = {
        ...sampleBook,
        title: 'Vedic Astronomy <Surya> & "Moon" Studies',
        abstract: 'Comprehensive research & analysis of ancient celestial models.',
      };

      const { xml } = generateCrossrefDepositXml(bookWithXmlChars);
      expect(xml).toContain('Vedic Astronomy &lt;Surya&gt; &amp; &quot;Moon&quot; Studies');
      expect(xml).not.toContain('<Surya>');
    });
  });

  describe('Deposit Client & Fallback Policy (P7-T07-S1, S2)', () => {
    it('returns provisional registration if credentials are not configured', async () => {
      // Client without credentials
      const client = new CrossrefDepositClient({
        username: '',
        password: '',
      });

      const res = await client.submitDeposit({
        book: sampleBook,
      });

      expect(res.isProvisional).toBe(true);
      expect(res.status).toBe('pending');
      expect(res.doi).toBe('10.60142/waims.vedic-astronomy-01');
      expect(res.message).toContain('Crossref publisher credentials unconfigured');
      expect(res.xmlPayload).toBeDefined();
    });

    it('submits to test gateway when credentials and testMode are provided', async () => {
      const client = new CrossrefDepositClient({
        username: 'waims_test_user',
        password: 'waims_test_password',
        testMode: true,
      });

      const res = await client.submitDeposit({
        book: sampleBook,
        testMode: true,
      });

      expect(res.isProvisional).toBe(false);
      expect(res.status).toBe('success');
      expect(res.message).toContain('Crossref Test Gateway');
    });
  });

  describe('Google Scholar Compliance Validator & Meta Tags (P7-T07-S3)', () => {
    it('passes all 4 Google Scholar inclusion guidelines on complete publication', () => {
      const report = validateGoogleScholarCompliance(sampleBook);

      expect(report.isCompliant).toBe(true);
      expect(report.checks.length).toBe(4);

      const checkIds = report.checks.map((c) => c.ruleId);
      expect(checkIds).toEqual([
        'single_paper_url',
        'citation_meta_tags',
        'public_abstract',
        'crawlable_pdf',
      ]);
      expect(report.checks.every((c) => c.passed)).toBe(true);
    });

    it('detects violations when crawlable PDF link or abstract is missing', () => {
      const incompleteBook: DoiBookMetadata = {
        ...sampleBook,
        pdfDownloadUrl: undefined, // Missing PDF!
        abstract: 'Too short', // Too short!
      };

      const report = validateGoogleScholarCompliance(incompleteBook);
      expect(report.isCompliant).toBe(false);

      const pdfCheck = report.checks.find((c) => c.ruleId === 'crawlable_pdf');
      expect(pdfCheck?.passed).toBe(false);

      const abstractCheck = report.checks.find((c) => c.ruleId === 'public_abstract');
      expect(abstractCheck?.passed).toBe(false);
    });

    it('generates complete Highwire Press citation_* meta tags', () => {
      const meta = generateScholarMetaTags(sampleBook);

      expect(meta.citation_title).toBe('Foundations of Vedic Astronomy & Planetary Cycles');
      expect(meta.citation_author).toEqual(['Somayaji, K. S.', 'Roy, Ananya']);
      expect(meta.citation_publication_date).toBe('2026/04/15');
      expect(meta.citation_doi).toBe('10.60142/waims.vedic-astronomy-01');
      expect(meta.citation_isbn).toBe('978-81-998877-0-1');
      expect(meta.citation_pdf_url).toBe('https://waims.org/api/media/download?id=pdf-vedic-astronomy');
      expect(meta.citation_abstract_html_url).toBe('https://waims.org/books/vedic-astronomy-01');
      expect(meta.citation_publisher).toBe('WAIMS Academic Press');
    });
  });
});
