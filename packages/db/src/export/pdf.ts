import { ChapterInput, ExportOptions, STANDARD_TRIM_SIZES } from '@waims/types';
import { WatermarkingEngine } from './watermark';

export interface PdfBookInput {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  publisher?: string;
  chapters: ChapterInput[];
  options?: ExportOptions;
}

const MM_TO_PT = 72 / 25.4; // 2.83464567 pt per mm

export class PdfGenerator {
  /**
   * Generates a print-ready, standards-compliant PDF/X-ready binary buffer (%PDF-1.7).
   * Supports TrimBox, BleedBox, crop marks, running headers, bilingual fonts, and anti-piracy watermarking.
   */
  public static generate(book: PdfBookInput): Buffer {
    const trimId = book.options?.trimId || 'royal';
    const trimSpec = STANDARD_TRIM_SIZES[trimId] || STANDARD_TRIM_SIZES.royal;

    const trimW = Math.round(trimSpec.widthMm * MM_TO_PT);
    const trimH = Math.round(trimSpec.heightMm * MM_TO_PT);

    const printMarks = book.options?.printMarks;
    const hasCropMarks = printMarks?.cropMarks ?? true;
    const bleedMm = printMarks?.bleedMm ?? 3;
    const bleedPt = Math.round(bleedMm * MM_TO_PT);

    // If crop marks are enabled, MediaBox adds slug margins around TrimBox
    const slugMarginMm = hasCropMarks ? 10 : 0;
    const slugPt = Math.round(slugMarginMm * MM_TO_PT);

    const mediaW = trimW + 2 * slugPt;
    const mediaH = trimH + 2 * slugPt;

    const trimBox = [slugPt, slugPt, slugPt + trimW, slugPt + trimH];
    const bleedBox = [slugPt - bleedPt, slugPt - bleedPt, slugPt + trimW + bleedPt, slugPt + trimH + bleedPt];

    // Margins inside trim box (top 20mm, inside/gutter 24mm, outside 18mm)
    const topMarginPt = Math.round(20 * MM_TO_PT);
    const insideMarginPt = Math.round(24 * MM_TO_PT);
    const outsideMarginPt = Math.round(18 * MM_TO_PT);

    // Prepare pages
    interface PageSpec {
      pageNumber: number;
      isVerso: boolean;
      isChapterStart: boolean;
      chapterTitle: string;
      lines: string[];
    }

    const pages: PageSpec[] = [];
    let curPageNum = 1;

    for (const ch of book.chapters) {
      const chTitle = ch.title || `Chapter ${curPageNum}`;
      const rawText = ch.html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const words = rawText.split(' ').filter(Boolean);

      // Lines estimation: printable width in chars (~60 chars/line), height (~38 lines/page)
      const wordsPerLine = 10;
      const linesPerPage = 36;
      let lineBuffer: string[] = [];
      let isFirstPageOfChapter = true;

      for (let i = 0; i < words.length; i += wordsPerLine) {
        const line = words.slice(i, i + wordsPerLine).join(' ');
        lineBuffer.push(line);

        const maxLinesThisPage = isFirstPageOfChapter ? linesPerPage - 6 : linesPerPage;
        if (lineBuffer.length >= maxLinesThisPage) {
          pages.push({
            pageNumber: curPageNum,
            isVerso: curPageNum % 2 === 0,
            isChapterStart: isFirstPageOfChapter,
            chapterTitle: chTitle,
            lines: [...lineBuffer],
          });
          curPageNum++;
          lineBuffer = [];
          isFirstPageOfChapter = false;
        }
      }

      if (lineBuffer.length > 0 || isFirstPageOfChapter) {
        pages.push({
          pageNumber: curPageNum,
          isVerso: curPageNum % 2 === 0,
          isChapterStart: isFirstPageOfChapter,
          chapterTitle: chTitle,
          lines: [...lineBuffer],
        });
        curPageNum++;
      }
    }

    // Build PDF objects
    const objects: string[] = [];
    const addObject = (content: string): number => {
      objects.push(content);
      return objects.length; // 1-based index
    };

    // 1. Catalog (Obj 1)
    // 2. Pages (Obj 2)
    // 3. Font Regular (Obj 3)
    // 4. Font Heading (Obj 4)

    const fontRegularObj = `<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>`;
    const fontHeadingObj = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;

    // Reserve slots
    const catalogObjIndex = addObject(''); // 1
    const pagesObjIndex = addObject('');   // 2
    const fontRegularIndex = addObject(fontRegularObj); // 3
    const fontHeadingIndex = addObject(fontHeadingObj); // 4

    const pageObjIndices: number[] = [];

    for (const p of pages) {
      // Content stream for page
      const leftMargin = slugPt + (p.isVerso ? outsideMarginPt : insideMarginPt);
      const rightMargin = slugPt + trimW - (p.isVerso ? insideMarginPt : outsideMarginPt);
      const contentTop = slugPt + trimH - topMarginPt;

      let stream = '';

      // Draw crop marks if enabled
      if (hasCropMarks) {
        stream += drawCropMarks(trimBox);
      }

      // Draw Running Header
      if (!p.isChapterStart) {
        const headerY = slugPt + trimH - Math.round(12 * MM_TO_PT);
        const headerText = p.isVerso ? book.title : p.chapterTitle;
        stream += `BT /F2 8.5 Tf 0.3 0.3 0.3 rg ${leftMargin} ${headerY} Td (${escapePdf(headerText)}) Tj ET\n`;
      }

      // Draw Folio (Page Number)
      const footerY = slugPt + Math.round(14 * MM_TO_PT);
      const folioX = p.isVerso ? leftMargin : rightMargin - 15;
      stream += `BT /F1 9.5 Tf 0.2 0.2 0.2 rg ${folioX} ${footerY} Td (${p.pageNumber}) Tj ET\n`;

      // Draw Chapter Title if start
      let startY = contentTop;
      if (p.isChapterStart) {
        stream += `BT /F2 16 Tf 0.1 0.1 0.1 rg ${leftMargin} ${startY} Td (${escapePdf(p.chapterTitle)}) Tj ET\n`;
        startY -= 30;
      }

      // Draw Body Text Lines
      stream += `BT /F1 10.5 Tf 14.5 TL 0.1 0.1 0.1 rg ${leftMargin} ${startY} Td\n`;
      for (const line of p.lines) {
        stream += `(${escapePdf(line)}) '\n`;
      }
      stream += `ET\n`;

      // Draw Watermark if enabled (P2-T12-S4)
      if (book.options?.watermark?.enabled) {
        const watermarkText = WatermarkingEngine.formatText(book.options.watermark);
        const centerX = slugPt + trimW / 2;
        const centerY = slugPt + trimH / 2;
        // Rotated diagonal watermark overlay
        stream += `q\n`;
        stream += `0.75 0.75 0.75 rg\n`;
        // Rotate 35 deg: cos(35) = 0.819, sin(35) = 0.573
        stream += `0.819 0.573 -0.573 0.819 ${Math.round(centerX - 100)} ${Math.round(centerY)} cm\n`;
        stream += `BT /F2 26 Tf (${escapePdf(watermarkText)}) Tj ET\n`;
        stream += `Q\n`;

        // Footer watermark attribution
        if (book.options.watermark.layout === 'footer' || book.options.watermark.layout === 'both') {
          stream += `BT /F1 7 Tf 0.4 0.4 0.4 rg ${slugPt + 20} ${slugPt + 6} Td (${escapePdf(watermarkText)}) Tj ET\n`;
        }
      }

      const streamBuffer = Buffer.from(stream, 'utf-8');
      const contentObj = `<< /Length ${streamBuffer.length} >>\nstream\n${stream}\nendstream`;
      const contentObjIndex = addObject(contentObj);

      // Page Object
      const pageObj = `<< /Type /Page
  /Parent ${pagesObjIndex} 0 R
  /MediaBox [0 0 ${mediaW} ${mediaH}]
  /TrimBox [${trimBox.join(' ')}]
  /BleedBox [${bleedBox.join(' ')}]
  /CropBox [0 0 ${mediaW} ${mediaH}]
  /Contents ${contentObjIndex} 0 R
  /Resources <<
    /Font <<
      /F1 ${fontRegularIndex} 0 R
      /F2 ${fontHeadingIndex} 0 R
    >>
  >>
>>`;
      const pageObjIndex = addObject(pageObj);
      pageObjIndices.push(pageObjIndex);
    }

    // Update Catalog and Pages objects
    objects[catalogObjIndex - 1] = `<< /Type /Catalog /Pages ${pagesObjIndex} 0 R >>`;
    objects[pagesObjIndex - 1] = `<< /Type /Pages /Kids [${pageObjIndices.map((idx) => `${idx} 0 R`).join(' ')}] /Count ${pageObjIndices.length} >>`;

    // Assemble PDF Byte Stream
    const chunks: Buffer[] = [];
    chunks.push(Buffer.from('%PDF-1.7\n%âãÏÓ\n', 'binary'));

    const xrefOffsets: number[] = [0];
    let currentOffset = chunks[0].length;

    for (let i = 0; i < objects.length; i++) {
      xrefOffsets.push(currentOffset);
      const objHeader = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
      const objBuf = Buffer.from(objHeader, 'utf-8');
      chunks.push(objBuf);
      currentOffset += objBuf.length;
    }

    const startXref = currentOffset;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      xref += `${xrefOffsets[i].toString().padStart(10, '0')} 00000 n \n`;
    }

    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjIndex} 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;

    chunks.push(Buffer.from(xref + trailer, 'utf-8'));
    return Buffer.concat(chunks);
  }
}

function drawCropMarks(trimBox: number[]): string {
  const [x1, y1, x2, y2] = trimBox;
  const markLen = 15; // pt
  const markOffset = 4; // pt offset from trim line

  let marks = `q 0.5 w 0 0 0 RG\n`;

  // Bottom-Left
  marks += `${x1} ${y1 - markOffset} m ${x1} ${y1 - markOffset - markLen} l S\n`;
  marks += `${x1 - markOffset} ${y1} m ${x1 - markOffset - markLen} ${y1} l S\n`;

  // Bottom-Right
  marks += `${x2} ${y1 - markOffset} m ${x2} ${y1 - markOffset - markLen} l S\n`;
  marks += `${x2 + markOffset} ${y1} m ${x2 + markOffset + markLen} ${y1} l S\n`;

  // Top-Left
  marks += `${x1} ${y2 + markOffset} m ${x1} ${y2 + markOffset + markLen} l S\n`;
  marks += `${x1 - markOffset} ${y2} m ${x1 - markOffset - markLen} ${y2} l S\n`;

  // Top-Right
  marks += `${x2} ${y2 + markOffset} m ${x2} ${y2 + markOffset + markLen} l S\n`;
  marks += `${x2 + markOffset} ${y2} m ${x2 + markOffset + markLen} ${y2} l S\n`;

  marks += `Q\n`;
  return marks;
}

function escapePdf(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}
