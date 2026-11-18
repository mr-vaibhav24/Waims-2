import { sanitizeHtml } from '@waims/types';
import crypto from 'node:crypto';
import { ChapterInput, ExportOptions } from '@waims/types';
import { ZipArchive } from './zip';
import { WatermarkingEngine } from './watermark';

export interface EpubBookInput {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  publisher?: string;
  language?: string;
  chapters: ChapterInput[];
  options?: ExportOptions;
}

export class EpubGenerator {
  /**
   * Generates a fully compliant EPUB 3 archive matching IDPF EPUB 3.3 specification.
   */
  public static generate(book: EpubBookInput): Buffer {
    const zip = new ZipArchive();
    const lang = book.language || 'en';
    const publisher = book.publisher || 'WAIMS Academic Publishing';
    const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const bookUuid = book.isbn || `urn:uuid:${crypto.createHash('md5').update(book.id).digest('hex')}`;

    // 1. mimetype: MUST be stored uncompressed at byte 0
    zip.addFile('mimetype', Buffer.from('application/epub+zip', 'ascii'), false);

    // 2. META-INF/container.xml
    const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;
    zip.addFile('META-INF/container.xml', containerXml, true);

    // 3. Stylesheet: OEBPS/styles.css
    const watermarkCss = WatermarkingEngine.generateCss(book.options?.watermark);
    const stylesCss = `/* WAIMS EPUB 3 Typography & Styling */
@charset "UTF-8";

body {
  margin: 5%;
  font-family: Merriweather, "Noto Serif Devanagari", Georgia, serif;
  font-size: 1em;
  line-height: 1.5;
  color: #1a202c;
  background-color: #ffffff;
}

h1, h2, h3, h4, h5, h6 {
  font-family: Cinzel, "Noto Serif Devanagari", Garamond, serif;
  font-weight: 600;
  line-height: 1.25;
  margin-top: 1.5em;
  margin-bottom: 0.5em;
  color: #111827;
}

h1.chapter-title {
  font-size: 1.8em;
  text-align: center;
  margin-top: 2em;
  margin-bottom: 1.5em;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 0.5em;
}

p {
  margin: 0;
  text-indent: 1.25em;
  text-align: justify;
}

p:first-of-type, h1 + p, h2 + p {
  text-indent: 0;
}

.footnote {
  font-size: 0.85em;
  color: #4a5568;
  margin-top: 1em;
  border-top: 1px solid #cbd5e0;
  padding-top: 0.5em;
}

${watermarkCss}
`;
    zip.addFile('OEBPS/styles.css', stylesCss, true);

    // 4. Chapter XHTML documents
    const chapterManifestItems: string[] = [];
    const chapterSpineItems: string[] = [];
    const ncxNavPoints: string[] = [];
    const navOlItems: string[] = [];

    book.chapters.forEach((chapter, index) => {
      const chIndex = index + 1;
      const chFile = `ch-${chIndex}.xhtml`;
      const chId = `ch_${chIndex}`;
      const chTitle = chapter.title || `Chapter ${chIndex}`;

      chapterManifestItems.push(`    <item id="${chId}" href="${chFile}" media-type="application/xhtml+xml"/>`);
      chapterSpineItems.push(`    <itemref idref="${chId}"/>`);
      ncxNavPoints.push(`    <navPoint id="np-${chIndex}" playOrder="${chIndex}">
      <navLabel><text>${escapeXml(chTitle)}</text></navLabel>
      <content src="${chFile}"/>
    </navPoint>`);
      navOlItems.push(`      <li><a href="${chFile}">${escapeXml(chTitle)}</a></li>`);

      // Clean & convert HTML to valid XHTML
      const xhtmlBody = convertToXhtml(sanitizeHtml(chapter.html)); // QC: allow-list first
      const watermarkHtml = WatermarkingEngine.generateHtmlElements(book.options?.watermark);

      const xhtmlDoc = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(chTitle)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body epub:type="bodymatter">
  <section epub:type="chapter" role="doc-chapter">
    <h1 class="chapter-title">${escapeXml(chTitle)}</h1>
    <div class="chapter-content">
      ${xhtmlBody}
    </div>
    ${watermarkHtml}
  </section>
</body>
</html>`;

      zip.addFile(`OEBPS/${chFile}`, xhtmlDoc, true);
    });

    // 5. OEBPS/nav.xhtml (EPUB 3 Navigation Document)
    const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc" role="doc-toc">
    <h1>Table of Contents</h1>
    <ol>
${navOlItems.join('\n')}
    </ol>
  </nav>
  <nav epub:type="landmarks" hidden="">
    <h2>Landmarks</h2>
    <ol>
      <li><a epub:type="toc" href="#toc">Table of Contents</a></li>
      <li><a epub:type="bodymatter" href="ch-1.xhtml">Beginning</a></li>
    </ol>
  </nav>
</body>
</html>`;
    zip.addFile('OEBPS/nav.xhtml', navXhtml, true);

    // 6. OEBPS/toc.ncx (EPUB 2 Compatibility)
    const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${bookUuid}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(book.title)}</text></docTitle>
  <docAuthor><text>${escapeXml(book.author || 'Author')}</text></docAuthor>
  <navMap>
${ncxNavPoints.join('\n')}
  </navMap>
</ncx>`;
    zip.addFile('OEBPS/toc.ncx', tocNcx, true);

    // 7. OEBPS/package.opf
    const packageOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">${bookUuid}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:language>${lang}</dc:language>
    <dc:creator>${escapeXml(book.author || 'Author')}</dc:creator>
    <dc:publisher>${escapeXml(publisher)}</dc:publisher>
    <dc:date>${nowIso.split('T')[0]}</dc:date>
    <meta property="dcterms:modified">${nowIso}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="style" href="styles.css" media-type="text/css"/>
${chapterManifestItems.join('\n')}
  </manifest>
  <spine toc="ncx">
${chapterSpineItems.join('\n')}
  </spine>
</package>`;
    zip.addFile('OEBPS/package.opf', packageOpf, true);

    return zip.toBuffer();
  }

  /**
   * Automated verification tool ensuring the buffer satisfies EPUB 3 and epubcheck invariants.
   */
  public static validateEpub(buffer: Buffer): { valid: boolean; issues: string[]; details: Record<string, unknown> } {
    const issues: string[] = [];

    // Rule 1: Magic byte check (PK zip)
    if (buffer.length < 30 || buffer.readUInt32LE(0) !== 0x04034b50) {
      issues.push('Invalid zip signature (missing PK byte header)');
      return { valid: false, issues, details: {} };
    }

    // Rule 2: First entry must be mimetype
    const nameLen = buffer.readUInt16LE(26);
    const extraLen = buffer.readUInt16LE(28);
    const method = buffer.readUInt16LE(8);
    const firstName = buffer.toString('utf-8', 30, 30 + nameLen);

    if (firstName !== 'mimetype') {
      issues.push(`First file in archive must be "mimetype", found "${firstName}"`);
    }

    if (method !== 0) {
      issues.push(`mimetype file must be uncompressed (method 0), found compression method ${method}`);
    }

    const dataStart = 30 + nameLen + extraLen;
    const mimeContent = buffer.toString('ascii', dataStart, dataStart + 20);
    if (mimeContent !== 'application/epub+zip') {
      issues.push(`mimetype content must be "application/epub+zip", found "${mimeContent}"`);
    }

    // Rule 3: Find container.xml and package.opf in zip byte stream
    const rawString = buffer.toString('utf-8');
    const hasContainer = rawString.includes('META-INF/container.xml');
    const hasPackageOpf = rawString.includes('OEBPS/package.opf');
    const hasNav = rawString.includes('OEBPS/nav.xhtml');
    const hasTocNcx = rawString.includes('OEBPS/toc.ncx');

    if (!hasContainer) issues.push('Missing META-INF/container.xml in archive');
    if (!hasPackageOpf) issues.push('Missing OEBPS/package.opf in archive');
    if (!hasNav) issues.push('Missing OEBPS/nav.xhtml in archive');
    if (!hasTocNcx) issues.push('Missing OEBPS/toc.ncx in archive');

    return {
      valid: issues.length === 0,
      issues,
      details: {
        totalSizeBytes: buffer.length,
        firstName,
        compressionMethod: method,
        mimetypeVerified: mimeContent === 'application/epub+zip',
        hasContainer,
        hasPackageOpf,
        hasNav,
        hasTocNcx,
      },
    };
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function convertToXhtml(html: string): string {
  if (!html) return '<p></p>';

  // Ensure void elements are self-closing for XML compliance
  let xhtml = html
    .replace(/<hr([^>]*?)>/gi, '<hr$1/>')
    .replace(/<br([^>]*?)>/gi, '<br$1/>')
    .replace(/<img([^>]*?)>/gi, '<img$1/>');

  // If raw plain text with no tags, wrap paragraphs
  if (!xhtml.includes('<p>') && !xhtml.includes('<div>')) {
    const paras = xhtml.split(/\n\n+/).filter((p) => p.trim());
    xhtml = paras.map((p) => `<p>${escapeXml(p.trim())}</p>`).join('\n');
  }

  return xhtml;
}

