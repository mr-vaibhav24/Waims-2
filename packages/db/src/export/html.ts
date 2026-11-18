import { sanitizeHtml } from '@waims/types';
import { ChapterInput, ExportOptions } from '@waims/types';
import { WatermarkingEngine } from './watermark';

export interface HtmlExportInput {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  publisher?: string;
  language?: string;
  chapters: ChapterInput[];
  options?: ExportOptions;
}

export class HtmlExportGenerator {
  /**
   * Generates a clean, standalone, semantic HTML5 edition with embedded responsive styles.
   */
  public static generate(book: HtmlExportInput): string {
    const lang = book.language || 'en';
    const publisher = book.publisher || 'WAIMS Academic Publishing';
    const author = book.author || 'Author';
    const watermarkCss = WatermarkingEngine.generateCss(book.options?.watermark);
    const watermarkHtml = WatermarkingEngine.generateHtmlElements(book.options?.watermark);

    // Build Table of Contents items
    const tocItems = book.chapters.map((ch, idx) => {
      const chNum = idx + 1;
      const chTitle = ch.title || `Chapter ${chNum}`;
      return `        <li><a href="#ch-${chNum}">${escapeHtml(chTitle)}</a></li>`;
    });

    // Build Chapter Sections
    const chapterSections = book.chapters.map((ch, idx) => {
      const chNum = idx + 1;
      const chTitle = ch.title || `Chapter ${chNum}`;
      return `    <section id="ch-${chNum}" class="book-chapter" role="doc-chapter">
      <header class="chapter-header">
        <span class="chapter-number">Chapter ${chNum}</span>
        <h2 class="chapter-title">${escapeHtml(chTitle)}</h2>
      </header>
      <div class="chapter-body">
        ${sanitizeHtmlBody(ch.html)}
      </div>
    </section>`;
    });

    return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(book.title)}</title>
  <meta name="author" content="${escapeHtml(author)}"/>
  <meta name="publisher" content="${escapeHtml(publisher)}"/>
  <style>
    :root {
      --font-body: Merriweather, "Noto Serif Devanagari", Georgia, serif;
      --font-heading: Cinzel, "Noto Serif Devanagari", Garamond, serif;
      --color-bg: #fdfdfd;
      --color-text: #1a202c;
      --color-muted: #718096;
      --color-border: #e2e8f0;
      --max-width: 780px;
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --color-bg: #121824;
        --color-text: #e2e8f0;
        --color-muted: #a0aec0;
        --color-border: #2d3748;
      }
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      padding: 0;
      font-family: var(--font-body);
      font-size: 1.05rem;
      line-height: 1.7;
      color: var(--color-text);
      background-color: var(--color-bg);
      -webkit-font-smoothing: antialiased;
    }

    .book-container {
      max-width: var(--max-width);
      margin: 0 auto;
      padding: 3rem 1.5rem;
    }

    /* Book Front Matter Header */
    .book-header {
      text-align: center;
      padding: 4rem 0 3rem 0;
      border-bottom: 2px solid var(--color-border);
      margin-bottom: 3rem;
    }

    .book-title {
      font-family: var(--font-heading);
      font-size: 2.5rem;
      font-weight: 700;
      line-height: 1.2;
      margin: 0 0 1rem 0;
      letter-spacing: -0.02em;
    }

    .book-author {
      font-size: 1.25rem;
      color: var(--color-muted);
      margin: 0 0 0.5rem 0;
    }

    .book-metadata {
      font-size: 0.9rem;
      color: var(--color-muted);
      margin-top: 1rem;
    }

    /* Table of Contents */
    .book-toc {
      background: rgba(0, 0, 0, 0.02);
      border: 1px solid var(--color-border);
      border-radius: 8px;
      padding: 2rem;
      margin-bottom: 4rem;
    }

    .book-toc h2 {
      font-family: var(--font-heading);
      font-size: 1.3rem;
      margin-top: 0;
      margin-bottom: 1rem;
      border-bottom: 1px solid var(--color-border);
      padding-bottom: 0.5rem;
    }

    .book-toc ol {
      padding-left: 1.5rem;
      margin: 0;
    }

    .book-toc li {
      margin-bottom: 0.5rem;
    }

    .book-toc a {
      color: inherit;
      text-decoration: none;
      transition: color 0.15s ease;
    }

    .book-toc a:hover {
      text-decoration: underline;
    }

    /* Chapter Content */
    .book-chapter {
      margin-bottom: 5rem;
      padding-top: 2rem;
    }

    .chapter-header {
      text-align: center;
      margin-bottom: 2.5rem;
      border-bottom: 1px solid var(--color-border);
      padding-bottom: 1.5rem;
    }

    .chapter-number {
      display: block;
      font-family: var(--font-heading);
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: var(--color-muted);
      margin-bottom: 0.5rem;
    }

    .chapter-title {
      font-family: var(--font-heading);
      font-size: 1.8rem;
      margin: 0;
      line-height: 1.3;
    }

    .chapter-body p {
      margin: 0 0 1.25em 0;
      text-align: justify;
      text-indent: 1.5em;
    }

    .chapter-body p:first-of-type {
      text-indent: 0;
    }

    /* Print Optimization (@media print) */
    @media print {
      body {
        background: #ffffff !important;
        color: #000000 !important;
        font-size: 10.5pt;
        line-height: 1.45;
      }

      .book-container {
        max-width: 100% !important;
        padding: 0 !important;
      }

      .book-chapter {
        break-before: page;
        page-break-before: always;
        margin-bottom: 0 !important;
      }

      .book-toc {
        break-after: page;
        page-break-after: always;
        border: none !important;
        background: none !important;
        padding: 0 !important;
      }

      @page {
        margin: 20mm 20mm 22mm 24mm;
        @bottom-right {
          content: counter(page);
        }
      }
    }

    ${watermarkCss}
  </style>
</head>
<body>
  <article class="book-container waims-book" role="document">
    <header class="book-header">
      <h1 class="book-title">${escapeHtml(book.title)}</h1>
      <p class="book-author">by ${escapeHtml(author)}</p>
      <div class="book-metadata">
        <span>${escapeHtml(publisher)}</span>
        ${book.isbn ? `<span> · ISBN: ${escapeHtml(book.isbn)}</span>` : ''}
      </div>
    </header>

    <nav class="book-toc" role="doc-toc">
      <h2>Table of Contents</h2>
      <ol>
${tocItems.join('\n')}
      </ol>
    </nav>

    <main class="book-content">
${chapterSections.join('\n\n')}
    </main>

    ${watermarkHtml}
  </article>
</body>
</html>`;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function sanitizeHtmlBody(html: string): string {
  if (!html) return '<p></p>';
  // If plain text without tags, wrap paragraphs
  if (!html.includes('<p>') && !html.includes('<div>')) {
    return html
      .split(/\n\n+/)
      .filter((p) => p.trim())
      .map((p) => `<p>${escapeHtml(p.trim())}</p>`)
      .join('\n');
  }
  // QC (P2-T12): previously any HTML with a tag was returned unchanged (scripts reached the export).
  return sanitizeHtml(html);
}

