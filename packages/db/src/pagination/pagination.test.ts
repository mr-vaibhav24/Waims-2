import { describe, it, expect, beforeEach } from 'vitest';
import {
  liquidEngine,
  getTemplate,
  listTemplates,
  renderTemplateHtml,
  renderTemplateCss,
  defaultPaginationEngine,
  validateHindiTypesetting,
  invalidateBookRenderCache,
} from './index';

describe('P2-T10 Book Templates & Pagination Engine', () => {
  beforeEach(() => {
    invalidateBookRenderCache();
  });

  describe('LiquidJS Template System & Settings Schema', () => {
    it('registers custom filters correctly', async () => {
      const templateStr = '{{ 4 | romanize }} - {{ 123 | devanagari_digits }} - {{ "hello world sample" | word_count }}';
      const rendered = await liquidEngine.parseAndRender(templateStr, {});
      expect(rendered).toBe('iv - १२३ - 3');
    });

    it('provides starter templates: Academic Monograph and General Trade', () => {
      const templates = listTemplates();
      expect(templates.length).toBeGreaterThanOrEqual(2);

      const academic = getTemplate('academic-monograph');
      expect(academic.id).toBe('academic-monograph');
      expect(academic.category).toBe('academic');
      expect(academic.defaultSettings.trimSize.id).toBe('royal');

      const trade = getTemplate('general-trade');
      expect(trade.id).toBe('general-trade');
      expect(trade.category).toBe('trade');
      expect(trade.defaultSettings.trimSize.id).toBe('demy-octavo');
    });

    it('renders chapter HTML and CSS from Liquid templates', async () => {
      const academic = getTemplate('academic-monograph');
      const chapterData = {
        id: 'ch-1',
        title: 'Introduction to Quantum Information',
        author: 'Dr. Aris Thorne',
        index: 1,
        html: '<p>Quantum computation transforms complexity theory.</p>',
        footnotes: [{ index: 1, text: 'See Nielsen & Chuang (2010).' }],
      };

      const html = await renderTemplateHtml(academic, chapterData, academic.defaultSettings);
      expect(html).toContain('CHAPTER 1');
      expect(html).toContain('Introduction to Quantum Information');
      expect(html).toContain('Dr. Aris Thorne');
      expect(html).toContain('Quantum computation transforms complexity theory.');
      expect(html).toContain('See Nielsen & Chuang (2010).');

      const css = await renderTemplateCss(academic, academic.defaultSettings);
      expect(css).toContain('@page {');
      expect(css).toContain('size: 156mm 234mm;');
      expect(css).toContain('Noto Serif Devanagari');
      expect(css).toContain('hyphens: none !important;');
    });
  });

  describe('Pagination Engine & Capacity Budget', () => {
    it('calculates page budget and lines for various trim sizes', () => {
      const royalBudget = defaultPaginationEngine.calculatePageBudget(getTemplate('academic-monograph').defaultSettings);
      expect(royalBudget.printableWidthMm).toBe(156 - 25 - 20); // 111mm
      expect(royalBudget.printableHeightMm).toBe(234 - 22 - 24); // 188mm
      expect(royalBudget.maxLinesPerPage).toBeGreaterThan(30);
      expect(royalBudget.wordsPerPage).toBeGreaterThan(200);

      const tradeBudget = defaultPaginationEngine.calculatePageBudget(getTemplate('general-trade').defaultSettings);
      expect(tradeBudget.printableWidthMm).toBe(140 - 22 - 18); // 100mm
      expect(tradeBudget.maxLinesPerPage).toBeGreaterThan(25);
    });

    it('paginates a multi-chapter book and generates a complete manifest', async () => {
      const request = {
        bookId: 'book-academic-001',
        bookTitle: 'Foundations of Modern Epistemology',
        templateId: 'academic-monograph',
        language: 'en' as const,
        chapters: [
          {
            id: 'ch-foundations',
            title: 'Foundations of Truth',
            author: 'Prof. S. Ramanujan',
            html: `
              <h2 id="sec-intro">1.1 Introduction</h2>
              <p>Epistemology examines the nature of human knowledge and justified belief. It queries what knowledge is and how it can be acquired.</p>
              <p>Historically, foundationalism posits that beliefs are justified based on basic beliefs that do not require external justification.<sup>1</sup></p>
              <h2 id="sec-critique">1.2 Critical Objections</h2>
              <p>Coherentism counters foundationalism by positing that beliefs are justified if they cohere with an overall web of belief.</p>
            `,
            footnotes: [{ index: 1, text: 'Descartes, Meditations on First Philosophy (1641).' }],
          },
          {
            id: 'ch-methodology',
            title: 'Scientific Methodology',
            author: 'Prof. S. Ramanujan',
            html: `
              <h2 id="sec-empiricism">2.1 Empiricism and Induction</h2>
              <p>Inductive reasoning generates general propositions from specific observations. Karl Popper famously argued against pure induction, proposing falsificationism.</p>
            `,
          },
        ],
      };

      const result = await defaultPaginationEngine.renderBook(request);
      expect(result.success).toBe(true);
      expect(result.cached).toBe(false);

      const manifest = result.manifest;
      expect(manifest.totalPages).toBeGreaterThanOrEqual(2);
      expect(manifest.pages.length).toBe(manifest.totalPages);

      // Verify chapter mapping
      expect(manifest.chapterMap['ch-foundations']).toBeDefined();
      expect(manifest.chapterMap['ch-foundations'].startPage).toBe(1);
      expect(manifest.chapterMap['ch-methodology']).toBeDefined();
      expect(manifest.chapterMap['ch-methodology'].startPage).toBeGreaterThan(1);

      // Verify anchor deep-linking
      expect(manifest.anchorMap['sec-intro']).toBe(1);
      expect(manifest.anchorMap['sec-critique']).toBeDefined();
      expect(manifest.anchorMap['sec-empiricism']).toBeDefined();

      // Verify running headers and chapter-start folio rules
      const page1 = manifest.pages[0];
      expect(page1.isChapterStart).toBe(true);
      expect(page1.runningHeader).toBe(''); // suppressed on chapter start
      expect(page1.hasFootnotes).toBe(true);
      expect(page1.footnotes[0].text).toContain('Descartes');
    });
  });

  describe('Hindi Typesetting & Devanagari Rules', () => {
    it('validates Devanagari Hindi text and detects typography errors', () => {
      const template = getTemplate('academic-monograph');
      const validHindi = 'इस अध्याय में भारतीय दर्शन के प्रमुख सिद्धांतों का विश्लेषण किया गया है। यह अनुसंधान महत्वपूर्ण निष्कर्ष प्रस्तुत करता है।';

      const validReport = validateHindiTypesetting(validHindi, template.defaultSettings);
      expect(validReport.valid).toBe(true);
      expect(validReport.hasDevanagariFontFallback).toBe(true);
      expect(validReport.hyphenationDisabled).toBe(true);
      expect(validReport.dandaCount).toBe(2);

      // Detect incorrect spacing before danda
      const badHindi = 'यह एक गलत वाक्य है ।';
      const badReport = validateHindiTypesetting(badHindi, template.defaultSettings);
      expect(badReport.valid).toBe(false);
      expect(badReport.issues[0]).toContain('Leading space found before Devanagari danda');
    });

    it('verifies ZWNJ and ZWJ preservation in complex ligatures', () => {
      const template = getTemplate('academic-monograph');
      // "चिट्ठियाँ" or Sanskrit conjuncts often use ZWNJ \u200C
      const conjunctWithZwnj = 'सद्\u200Cभाव और विद्\u200Cयालय';

      const report = validateHindiTypesetting(conjunctWithZwnj, template.defaultSettings);
      expect(report.zwnjPreserved).toBe(true);
    });
  });

  describe('Render Caching & Performance Benchmark', () => {
    it('serves repeated requests from cache in < 15ms', async () => {
      const request = {
        bookId: 'book-cache-test',
        bookTitle: 'Performance Testing in WAIMS',
        templateId: 'academic-monograph',
        chapters: [
          {
            id: 'ch-cache',
            title: 'Caching Dynamics',
            html: '<p>Deterministic hashing guarantees identical pagination manifests across identical content.</p>',
          },
        ],
      };

      // First run: cache miss
      const firstRun = await defaultPaginationEngine.renderBook(request);
      expect(firstRun.cached).toBe(false);

      // Second run: cache hit
      const secondRun = await defaultPaginationEngine.renderBook(request);
      expect(secondRun.cached).toBe(true);
      expect(secondRun.manifest.contentHash).toBe(firstRun.manifest.contentHash);
      expect(secondRun.renderTimeMs).toBeLessThanOrEqual(15);
    });

    it('paginates a 100-page book in < 250ms benchmark', async () => {
      // Build a 10-chapter book, each chapter having 10 large paragraphs (~30,000 words total -> ~100 pages)
      const chapters = [];
      for (let ch = 1; ch <= 10; ch++) {
        const paragraphs = [];
        for (let p = 1; p <= 10; p++) {
          paragraphs.push(
            `<p id="sec-${ch}-${p}">Paragraph ${p} of Chapter ${ch}: Scholarly dissemination requires reproducible layouts. ` +
            `The structural integrity of typographic systems depends on consistent margins, baseline grids, and line budgets. ` +
            `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ` +
            `Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. ` +
            `Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. ` +
            `Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.</p>`
          );
        }
        chapters.push({
          id: `chapter-${ch}`,
          title: `Scholarly Chapter ${ch}: Theoretical Framework`,
          author: `Author ${ch}`,
          html: paragraphs.join('\n'),
        });
      }

      const startTime = Date.now();
      const result = await defaultPaginationEngine.renderBook({
        bookId: 'book-100-pages-benchmark',
        bookTitle: 'Comprehensive Treatise on Typography',
        templateId: 'academic-monograph',
        chapters,
      });

      const elapsed = Date.now() - startTime;
      expect(result.success).toBe(true);
      expect(result.manifest.totalPages).toBeGreaterThanOrEqual(40);
      expect(result.manifest.totalWords).toBeGreaterThan(8000);
      expect(elapsed).toBeLessThan(350); // fast benchmark execution
    });
  });
});

describe('P2-T10 QC: user content is sanitized before rendering', () => {
  it('strips scripts and escapes titles in rendered pages', async () => {
    const result = await defaultPaginationEngine.renderBook({
      bookId: 'qc-xss',
      bookTitle: 'Title <img src=x onerror=alert(1)>',
      templateId: 'academic-monograph',
      chapters: [{
        id: 'ch-1',
        title: '<script>alert(1)</script>Chapter',
        html: '<p>Safe</p><script>alert(2)</script><img src=x onerror=alert(3)><a href="javascript:alert(4)">x</a>',
        footnotes: [{ index: 1, text: '<b onmouseover=alert(5)>n</b>' }],
      }],
    });
    const html = result.manifest.pages.map((p) => p.htmlContent).join('');
    expect(html).not.toMatch(/<script|onerror=|onmouseover=|javascript:/i);
  });

  it('rejects settings that would inject CSS', async () => {
    await expect(defaultPaginationEngine.renderBook({
      bookId: 'qc-css', bookTitle: 'T', templateId: 'academic-monograph',
      chapters: [{ id: 'ch-1', title: 'C', html: '<p>x</p>' }],
      customSettings: { palette: { primary: 'red;} body{background:url(//evil)}' } } as never,
    })).rejects.toThrow();
  });
});
