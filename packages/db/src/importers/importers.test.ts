import { describe, it, expect } from 'vitest';
import { ImportService } from './index';

describe('Document Importers and AST Parsing', () => {
  it('rejects oversized files exceeding 50MB limit', () => {
    const oversizedBytes = 55 * 1024 * 1024; // 55 MB
    expect(() => ImportService.validate(oversizedBytes, 'docx')).toThrow(
      /exceeds maximum allowed limit of 50MB/
    );
  });

  it('rejects unsupported file formats', () => {
    expect(() => ImportService.validate(1024, 'exe' as any)).toThrow(
      /Unsupported import format/
    );
  });

  it('parses pasted markdown content into structured headings and paragraphs', () => {
    const markdown = (
      '# Chapter 1: Introduction\n\n' +
      'In this chapter we study complex analysis and contour integrals.\n\n' +
      '## Key Properties\n\n' +
      '- Analyticity\n' +
      '- Cauchy-Riemann equations\n\n' +
      '$$f(z) = u(x,y) + iv(x,y)$$'
    );

    const report = ImportService.parsePaste(markdown, false);

    expect(report.format).toBe('paste');
    expect(report.elementsCount.heading).toBe(2);
    expect(report.elementsCount.list_item).toBe(2);
    expect(report.elementsCount.equation).toBe(1);
    expect(report.fidelityScorePct).toBe(100);
    expect(report.wordCount).toBeGreaterThan(15);
  });

  it('detects and strips malicious XSS payload in clipboard paste', () => {
    const malicious = (
      '# Safe Header\n\n' +
      '<script>document.cookie = "stolen";</script>' +
      '<iframe src="https://evil.example.com"></iframe>\n\n' +
      'Legitimate paragraph discussing academic research.'
    );

    const report = ImportService.parsePaste(malicious, true);

    expect(report.warnings.length).toBeGreaterThanOrEqual(1);
    expect(report.warnings[0].code).toBe('xss_script_stripped');
    expect(report.warnings[0].severity).toBe('dropped');

    // Ensure script tags and evil iframe are omitted from all elements
    for (const elem of report.elements) {
      expect(elem.text).not.toContain('<script>');
      expect(elem.text).not.toContain('evil.example.com');
    }
  });

  it('processes import requests and calculates word count and pages', () => {
    const report = ImportService.processRequest({
      bookId: 'book-sample-123',
      format: 'markdown',
      fileName: 'thesis_intro.md',
      fileSizeBytes: 2048,
      content: '# Abstract\n\nThis is a complete doctoral dissertation thesis.',
      isBase64: false,
    });

    expect(report.originalFileName).toBe('thesis_intro.md');
    expect(report.scannedClean).toBe(true);
    expect(report.pageCountEstimated).toBeGreaterThanOrEqual(1);
  });
});
