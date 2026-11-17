import {
  type BookTemplateSettings,
  type ChapterInput,
  type PageItem,
  type PaginationManifest,
  type RenderRequest,
  type RenderResponse,
  BookTemplateSettingsSchema,
  RenderRequestSchema,
  sanitizeHtml,
  escapeHtml,
} from '@waims/types';
import { getTemplate } from './templates';
import { getOrComputeCachedRender, computeContentSettingsHash } from './caching';
import { validateHindiTypesetting } from './hindi';

interface ParagraphBlock {
  type: 'p' | 'h1' | 'h2' | 'h3' | 'blockquote' | 'ul' | 'ol' | 'div';
  id?: string;
  html: string;
  text: string;
  estimatedLines: number;
}

export class PaginationEngine {
  /**
   * Calculates the capacity budget per page given trim size, margins, and typography.
   */
  public calculatePageBudget(settings: BookTemplateSettings) {
    const { trimSize, margins, typography } = settings;

    const printableWidthMm = Math.max(50, trimSize.widthMm - margins.insideMm - margins.outsideMm);
    const printableHeightMm = Math.max(80, trimSize.heightMm - margins.topMm - margins.bottomMm);

    // Line height in mm: points * 0.352778 mm/pt
    const lineHeightMm = typography.bodyFontSizePt * typography.bodyLineHeight * 0.3528;
    const maxLinesPerPage = Math.floor(printableHeightMm / lineHeightMm);

    // Average characters per line (approx 0.18mm per char at standard proportions)
    const avgCharsPerLine = Math.floor(printableWidthMm / (typography.bodyFontSizePt * 0.18));
    // Average words per page (approx 5.5 chars per word + space)
    const wordsPerPage = Math.floor((maxLinesPerPage * avgCharsPerLine) / 6);

    return {
      printableWidthMm,
      printableHeightMm,
      lineHeightMm,
      maxLinesPerPage,
      avgCharsPerLine,
      wordsPerPage,
    };
  }

  /**
   * Parses chapter HTML into structural blocks and estimates line heights.
   */
  private parseHtmlBlocks(html: string, charsPerLine: number): ParagraphBlock[] {
    const blocks: ParagraphBlock[] = [];
    // Match block level elements
    const blockRegex = /<(p|h1|h2|h3|blockquote|ul|ol)([^>]*)>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;

    while ((match = blockRegex.exec(html)) !== null) {
      const tag = match[1].toLowerCase() as ParagraphBlock['type'];
      const attrs = match[2];
      const innerHtml = match[3];

      // Extract id if present
      const idMatch = attrs.match(/id=["']([^"']+)["']/i);
      const id = idMatch ? idMatch[1] : undefined;

      const text = innerHtml.replace(/<[^>]*>/g, '').trim();
      const length = Math.max(1, text.length);

      let estimatedLines = Math.ceil(length / charsPerLine);
      if (tag === 'h1') estimatedLines += 3; // header spacing
      if (tag === 'h2') estimatedLines += 2;
      if (tag === 'h3') estimatedLines += 1;

      blocks.push({
        type: tag,
        id,
        html: match[0],
        text,
        estimatedLines,
      });
    }

    // If no HTML tags matched, wrap as plain paragraphs
    if (blocks.length === 0 && html.trim().length > 0) {
      const paras = html.split(/\n\s*\n/);
      for (const p of paras) {
        const text = p.trim();
        if (text) {
          const estimatedLines = Math.max(1, Math.ceil(text.length / charsPerLine));
          blocks.push({
            type: 'p',
            html: `<p>${text}</p>`,
            text,
            estimatedLines,
          });
        }
      }
    }

    return blocks;
  }

  /**
   * Paginates a single chapter across discrete pages.
   */
  public paginateChapter(
    chapter: ChapterInput,
    _chapterIndex: number,
    startPageNumber: number,
    settings: BookTemplateSettings
  ): PageItem[] {
    const budget = this.calculatePageBudget(settings);
    const blocks = this.parseHtmlBlocks(chapter.html, budget.avgCharsPerLine);

    const pages: PageItem[] = [];
    let currentPageNum = startPageNumber;

    let currentBlocks: ParagraphBlock[] = [];
    let currentLines = 0;
    let isStart = true;

    // Initial page reserve: chapter opener takes ~10-12 lines of header space
    const chapterOpenerLineDeduction = 10;
    let currentCapacity = budget.maxLinesPerPage - chapterOpenerLineDeduction;

    const commitPage = () => {
      const isVerso = currentPageNum % 2 === 0;
      const isRecto = !isVerso;

      const pageText = currentBlocks.map((b) => b.text).join(' ');
      const wordCount = pageText.split(/\s+/).filter(Boolean).length;
      const charCount = pageText.length;

      const anchorsOnPage: string[] = [];
      if (isStart) {
        anchorsOnPage.push(chapter.id);
      }
      for (const b of currentBlocks) {
        if (b.id) anchorsOnPage.push(b.id);
      }

      // Format running headers
      let runningHeader = '';
      if (!isStart) {
        if (settings.headersFooters.runningHeaderMode === 'title-chapter') {
          runningHeader = isVerso
            ? settings.headersFooters.runningHeaderVerso
            : chapter.title;
        } else if (settings.headersFooters.runningHeaderMode === 'chapter-only') {
          runningHeader = chapter.title;
        } else if (settings.headersFooters.runningHeaderMode === 'book-author') {
          runningHeader = isVerso
            ? settings.headersFooters.runningHeaderVerso
            : (chapter.author || settings.headersFooters.runningHeaderRecto);
        }
      }

      // Format running footer / folio
      let displayPage = String(currentPageNum);
      if (settings.headersFooters.folioFormat === 'roman') {
        // Convert to roman
        displayPage = this.toRoman(currentPageNum);
      }

      let runningFooter = displayPage;
      if (isStart && settings.headersFooters.hideFolioOnChapterStart) {
        runningFooter = '';
      }

      // Footnotes associated with this page
      const pageFootnotes = (chapter.footnotes || []).filter((fn) =>
        currentBlocks.some((b) => b.html.includes(`<sup>${fn.index}</sup>`) || b.html.includes(`[${fn.index}]`))
      );

      const htmlContent = `
<div class="paged-page ${isVerso ? 'verso' : 'recto'} ${isStart ? 'chapter-start' : ''}" data-page="${currentPageNum}">
  ${runningHeader ? `<div class="running-header">${runningHeader}</div>` : ''}
  <div class="page-content">
    ${isStart ? `<div class="chapter-heading-block"><h2>${chapter.title}</h2></div>` : ''}
    ${currentBlocks.map((b) => b.html).join('\n')}
  </div>
  ${pageFootnotes.length > 0 ? `
    <div class="page-footnotes">
      <div class="fn-rule"></div>
      ${pageFootnotes.map((fn) => `<div class="fn-item"><sup>${fn.index}</sup> ${fn.text}</div>`).join('')}
    </div>
  ` : ''}
  ${runningFooter ? `<div class="running-footer">${runningFooter}</div>` : ''}
</div>
      `.trim();

      pages.push({
        pageNumber: currentPageNum,
        displayPage,
        isVerso,
        isRecto,
        isChapterStart: isStart,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        sectionAnchors: anchorsOnPage,
        runningHeader,
        runningFooter,
        wordCount,
        charCount,
        hasFootnotes: pageFootnotes.length > 0,
        footnotes: pageFootnotes,
        htmlContent,
      });

      currentPageNum++;
      currentBlocks = [];
      currentLines = 0;
      isStart = false;
      currentCapacity = budget.maxLinesPerPage;
    };

    for (const block of blocks) {
      if (currentLines + block.estimatedLines > currentCapacity && currentBlocks.length > 0) {
        commitPage();
      }
      currentBlocks.push(block);
      currentLines += block.estimatedLines;
    }

    if (currentBlocks.length > 0 || isStart) {
      commitPage();
    }

    return pages;
  }

  private toRoman(num: number): string {
    const romanMap: [number, string][] = [
      [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
      [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
      [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
    ];
    let res = '';
    let n = num;
    for (const [v, r] of romanMap) {
      while (n >= v) {
        res += r;
        n -= v;
      }
    }
    return res || String(num);
  }

  /**
   * Full multi-chapter book pagination pipeline with caching and manifest generation.
   */
  public async renderBook(rawRequest: RenderRequest): Promise<RenderResponse> {
    const startTime = Date.now();
    // QC (P2-T10): templates and the paginator insert these values into HTML without
    // escaping, so clean them here, once: allow-list chapter HTML, escape plain text,
    // and re-validate settings (they are written into CSS).
    const parsed = RenderRequestSchema.parse(rawRequest);
    const request: RenderRequest = {
      ...parsed,
      bookTitle: escapeHtml(parsed.bookTitle),
      bookAuthor: parsed.bookAuthor ? escapeHtml(parsed.bookAuthor) : undefined,
      chapters: parsed.chapters.map((c) => ({
        ...c,
        title: escapeHtml(c.title),
        author: c.author ? escapeHtml(c.author) : undefined,
        html: sanitizeHtml(c.html),
        footnotes: c.footnotes?.map((f) => ({ ...f, text: escapeHtml(f.text) })),
      })),
    };
    const templateId = request.templateId || 'academic-monograph';
    const template = getTemplate(templateId);

    // Merge settings
    const mergedSettings: BookTemplateSettings = BookTemplateSettingsSchema.parse({
      ...template.defaultSettings,
      ...(request.customSettings || {}),
      headersFooters: {
        ...template.defaultSettings.headersFooters,
        // CSS-safe copy of the raw title (it is written into a CSS content string).
        runningHeaderVerso: parsed.bookTitle.replace(/["\\<>{};\r\n]/g, '').slice(0, 120),
        ...(request.customSettings?.headersFooters || {}),
      },
    });

    // Content + Settings Hash for Caching
    const hash = computeContentSettingsHash(
      request.bookId,
      templateId,
      request.chapters,
      mergedSettings
    );

    // Check cache
    const cached = getOrComputeCachedRender(hash);
    if (cached) {
      return {
        success: true,
        manifest: cached,
        cached: true,
        renderTimeMs: Date.now() - startTime,
        warnings: [],
      };
    }

    // Hindi typesetting validation
    const warnings: string[] = [];
    if (request.language === 'hi' || request.language === 'bilingual') {
      const sampleText = request.chapters.map((c) => c.html).join(' ');
      const hindiValidation = validateHindiTypesetting(sampleText, mergedSettings);
      if (!hindiValidation.valid) {
        warnings.push(...hindiValidation.issues);
      }
    }

    // Paginate all chapters sequentially
    const allPages: PageItem[] = [];
    const chapterMap: Record<string, { startPage: number; endPage: number; title: string; anchor: string }> = {};
    const anchorMap: Record<string, number> = {};

    let currentStartPage = 1;

    for (let i = 0; i < request.chapters.length; i++) {
      const chapter = request.chapters[i];
      const chapterPages = this.paginateChapter(chapter, i + 1, currentStartPage, mergedSettings);

      const startPage = currentStartPage;
      const endPage = currentStartPage + chapterPages.length - 1;

      chapterMap[chapter.id] = {
        startPage,
        endPage,
        title: chapter.title,
        anchor: `#page-${startPage}`,
      };

      for (const p of chapterPages) {
        allPages.push(p);
        for (const anchor of p.sectionAnchors) {
          anchorMap[anchor] = p.pageNumber;
        }
      }

      currentStartPage = endPage + 1;
    }

    const totalWords = allPages.reduce((sum, p) => sum + p.wordCount, 0);

    const manifest: PaginationManifest = {
      bookId: request.bookId,
      templateId,
      settingsHash: hash,
      contentHash: hash,
      generatedAt: new Date().toISOString(),
      totalPages: allPages.length,
      totalWords,
      pages: allPages,
      chapterMap,
      anchorMap,
    };

    // Cache the result
    getOrComputeCachedRender(hash, manifest);

    return {
      success: true,
      manifest,
      cached: false,
      renderTimeMs: Date.now() - startTime,
      warnings,
    };
  }
}

export const defaultPaginationEngine = new PaginationEngine();
