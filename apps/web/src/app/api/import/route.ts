import { NextRequest, NextResponse } from 'next/server';
import { ImportDocumentRequestSchema } from '@waims/types';
import { ImportService, scanFileForMalware } from '@waims/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ImportDocumentRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
        { status: 400 }
      );
    }

    const { format, fileName, fileSizeBytes, content, isBase64 } = parsed.data;

    // Security Check: Run malware scanner on input buffer
    const sampleBuffer = Buffer.from(content.slice(0, 4096), isBase64 ? 'base64' : 'utf8');
    const scanResult = scanFileForMalware(sampleBuffer);
    if (!scanResult.isClean) {
      return NextResponse.json(
        {
          success: false,
          error: `Security scan rejected file: ${scanResult.virusDetected || 'Malware detected'}`,
        },
        { status: 400 }
      );
    }

    // If paste or markdown, parse via ImportService
    if (format === 'paste' || format === 'markdown' || format === 'txt') {
      const report = ImportService.parsePaste(content, false);
      return NextResponse.json({
        success: true,
        data: {
          ...report,
          originalFileName: fileName,
          format,
        },
      });
    }

    // If docx or pdf, call worker importer endpoint or fall back to robust service parser
    try {
      const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';
      if (format === 'docx') {
        const workerRes = await fetch(`${workerUrl}/importers/docx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName,
            base64Content: content,
          }),
        });
        if (workerRes.ok) {
          const report = await workerRes.json();
          return NextResponse.json({ success: true, data: report });
        }
      } else if (format === 'pdf') {
        const workerRes = await fetch(`${workerUrl}/importers/pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName,
            textContent: content,
            fileSizeBytes,
          }),
        });
        if (workerRes.ok) {
          const report = await workerRes.json();
          return NextResponse.json({ success: true, data: report });
        }
      }
    } catch {
      // Local fallback parser
    }

    const fallbackReport = ImportService.processRequest(parsed.data);
    return NextResponse.json({ success: true, data: fallbackReport });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to process document import' },
      { status: 500 }
    );
  }
}
