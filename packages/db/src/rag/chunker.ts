import crypto from 'node:crypto';
import type { RagChunk, RagAccessLevel, RagEntityType } from '@waims/types';

export interface ChunkDocumentParams {
  entityType?: RagEntityType;
  entityId: string;
  bookId: string;
  bookTitle: string;
  hindiTitle?: string;
  chapterId?: string;
  chapterNumber?: number;
  chapterTitle?: string;
  authorId: string;
  authorName: string;
  language?: string;
  content: string;
  sectionTitle?: string;
  accessLevel?: RagAccessLevel;
  aiOptIn?: boolean;
  startPage?: number;
  maxWordsPerChunk?: number;
  overlapWords?: number;
}

/**
 * Generates an Anthropic-style contextual retrieval header.
 * Embeds global document hierarchy directly into the chunk text for accurate vector embeddings.
 */
export function buildContextualHeader(params: {
  bookTitle: string;
  hindiTitle?: string;
  chapterNumber?: number;
  chapterTitle?: string;
  authorName: string;
  language?: string;
  sectionTitle?: string;
}): string {
  const isHindi = params.language === 'hi' || /[\u0900-\u097F]/.test(params.bookTitle) || Boolean(params.hindiTitle);
  const titleDisplay = params.hindiTitle ? `${params.bookTitle} (${params.hindiTitle})` : params.bookTitle;

  if (isHindi) {
    const chPart = params.chapterNumber
      ? `अध्याय ${params.chapterNumber}: ${params.chapterTitle || 'मुख्य भाग'}`
      : (params.chapterTitle ? `अध्याय: ${params.chapterTitle}` : '');
    const secPart = params.sectionTitle ? ` | अनुभाग: "${params.sectionTitle}"` : '';
    const chString = chPart ? ` | ${chPart}` : '';
    return `[पुस्तक: "${titleDisplay}"${chString} | लेखक: ${params.authorName}${secPart}]`;
  }

  const chPart = params.chapterNumber
    ? `Chapter ${params.chapterNumber}: ${params.chapterTitle || 'General'}`
    : (params.chapterTitle ? `Chapter: ${params.chapterTitle}` : '');
  const secPart = params.sectionTitle ? ` | Section: "${params.sectionTitle}"` : '';
  const chString = chPart ? ` | ${chPart}` : '';
  return `[Book: "${params.bookTitle}"${chString} | Author: ${params.authorName}${secPart}]`;
}

/**
 * Section-based chunking with contextual retrieval headers.
 * Respects paragraph boundaries and Devanagari sentence dandas (।).
 */
export function chunkDocument(params: ChunkDocumentParams): RagChunk[] {
  const {
    entityType = 'chapter',
    entityId,
    bookId,
    bookTitle,
    hindiTitle,
    chapterId,
    chapterNumber,
    chapterTitle,
    authorId,
    authorName,
    language = 'en',
    content,
    accessLevel = 'free',
    aiOptIn = true,
    startPage = 1,
    maxWordsPerChunk = 350,
    overlapWords = 50,
  } = params;

  if (!content || !content.trim()) {
    return [];
  }

  // Split by markdown headings or double newlines (paragraphs)
  const rawSections = content.split(/(?=\n#{1,3}\s+)/g);
  const chunks: RagChunk[] = [];
  let chunkIndex = 0;
  let runningWordCount = 0;

  for (const rawSec of rawSections) {
    const trimmedSec = rawSec.trim();
    if (!trimmedSec) continue;

    // Detect section heading if present
    let currentSectionTitle = params.sectionTitle;
    let secBody = trimmedSec;
    const headerMatch = trimmedSec.match(/^#{1,3}\s+(.+)$/m);
    if (headerMatch) {
      currentSectionTitle = headerMatch[1].trim();
      secBody = trimmedSec.replace(/^#{1,3}\s+.+$/m, '').trim();
    }

    if (!secBody) continue;

    // Split section body into paragraphs
    const paragraphs = secBody.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    let currentChunkWords: string[] = [];

    const flushChunk = () => {
      if (currentChunkWords.length === 0) return;
      const chunkText = currentChunkWords.join(' ');
      const wordsInChunk = currentChunkWords.length;

      const contextHeader = buildContextualHeader({
        bookTitle,
        hindiTitle,
        chapterNumber,
        chapterTitle,
        authorName,
        language,
        sectionTitle: currentSectionTitle,
      });

      const fullText = `${contextHeader}\n\n${chunkText}`;
      const pageEstimate = startPage + Math.floor(runningWordCount / 250);

      chunks.push({
        id: crypto.randomUUID(),
        entityType,
        entityId,
        bookId,
        bookTitle,
        chapterId,
        chapterTitle,
        authorId,
        authorName,
        language,
        chunkIndex,
        pageNumber: pageEstimate,
        sectionTitle: currentSectionTitle,
        content: chunkText,
        contextHeader,
        fullText,
        accessLevel,
        aiOptIn,
        createdAt: new Date().toISOString(),
      });

      chunkIndex++;
      runningWordCount += wordsInChunk;

      // Keep overlap words for the next chunk
      if (overlapWords > 0 && currentChunkWords.length > overlapWords) {
        currentChunkWords = currentChunkWords.slice(-overlapWords);
      } else {
        currentChunkWords = [];
      }
    };

    for (const para of paragraphs) {
      const paraWords = para.split(/\s+/).filter(Boolean);

      if (currentChunkWords.length + paraWords.length > maxWordsPerChunk && currentChunkWords.length >= 60) {
        flushChunk();
      }

      // If a single paragraph is larger than maxWordsPerChunk, split it by sentence boundaries
      if (paraWords.length > maxWordsPerChunk) {
        // Sentence boundary regex matching English (.!?) and Hindi (।॥)
        const sentences = para.split(/(?<=[.!?।॥])\s+/).filter(Boolean);
        for (const sentence of sentences) {
          const sentWords = sentence.split(/\s+/).filter(Boolean);
          if (currentChunkWords.length + sentWords.length > maxWordsPerChunk && currentChunkWords.length >= 60) {
            flushChunk();
          }
          currentChunkWords.push(...sentWords);
        }
      } else {
        currentChunkWords.push(...paraWords);
      }
    }

    if (currentChunkWords.length > 0) {
      flushChunk();
    }
  }

  return chunks;
}

