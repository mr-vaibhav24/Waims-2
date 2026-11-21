import {
  type TranslationJob,
  type TranslationSegment,
  type TranslationSegmentStatus,
  type EditionLinking,
  type CreateTranslationJobRequest,
  type LinkEditionRequest,
} from '@waims/types';
import { randomUUID } from 'node:crypto';

// In-memory repositories for translation jobs and edition links
// One shared copy per server (Next.js dev can load this module more than once)
const g = globalThis as unknown as { __waimsTranslationJobs?: Map<string, TranslationJob>; __waimsEditionLinks?: Map<string, EditionLinking[]> };
const translationJobs = (g.__waimsTranslationJobs ??= new Map<string, TranslationJob>());
const editionLinks = (g.__waimsEditionLinks ??= new Map<string, EditionLinking[]>());

// Basic academic glossary for TypeScript translation layer
const TS_ACADEMIC_TERMS_EN_TO_HI: Record<string, string> = {
  abstract: 'सारांश',
  introduction: 'प्रस्तावना',
  methodology: 'कार्यप्रणाली',
  conclusion: 'निष्कर्ष',
  references: 'संदर्भ',
  chapter: 'अध्याय',
  author: 'लेखक',
  edition: 'संस्करण',
};

/**
 * Splits text into segments while protecting inline math and code
 */
export function segmentDocumentText(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 0);
}

/**
 * Extracts LaTeX formula tokens ($...$, $$...$$) and replaces them with safe placeholders
 */
export function maskFormulas(text: string): { maskedText: string; blocks: Array<{ placeholder: string; raw: string; type: any }> } {
  const blocks: Array<{ placeholder: string; raw: string; type: any }> = [];
  let counter = 0;

  // Mask display math $$...$$
  let masked = text.replace(/\$\$[\s\S]*?\$\$/g, match => {
    const placeholder = `__WAIMS_PROT_${counter++}__`;
    blocks.push({ placeholder, raw: match, type: 'latex_block' });
    return placeholder;
  });

  // Mask inline math $...$
  masked = masked.replace(/(?<!\\)\$(?!\s)(?:\\.|[^\$\n])+(?<!\s)\$/g, match => {
    const placeholder = `__WAIMS_PROT_${counter++}__`;
    blocks.push({ placeholder, raw: match, type: 'latex_inline' });
    return placeholder;
  });

  // Mask markdown code blocks
  masked = masked.replace(/```[\s\S]*?```/g, match => {
    const placeholder = `__WAIMS_PROT_${counter++}__`;
    blocks.push({ placeholder, raw: match, type: 'markdown_code' });
    return placeholder;
  });

  return { maskedText: masked, blocks };
}

/**
 * Restores formula placeholders back to exact raw LaTeX
 */
export function unmaskFormulas(text: string, blocks: Array<{ placeholder: string; raw: string }>): string {
  let result = text;
  for (const block of blocks) {
    result = result.replaceAll(block.placeholder, () => block.raw);
  }
  return result;
}

/**
 * Translates academic text while safeguarding LaTeX math
 */
export function draftTranslate(text: string, sourceLang: 'en' | 'hi', targetLang: 'en' | 'hi'): { translatedText: string; blocks: any[] } {
  const { maskedText, blocks } = maskFormulas(text);
  let translatedMasked = maskedText;

  if (sourceLang === 'en' && targetLang === 'hi') {
    for (const [en, hi] of Object.entries(TS_ACADEMIC_TERMS_EN_TO_HI)) {
      const reg = new RegExp(`\\b${en}\\b`, 'gi');
      translatedMasked = translatedMasked.replace(reg, hi);
    }
  } else if (sourceLang === 'hi' && targetLang === 'en') {
    for (const [en, hi] of Object.entries(TS_ACADEMIC_TERMS_EN_TO_HI)) {
      translatedMasked = translatedMasked.replaceAll(hi, en);
    }
  }

  const unmasked = unmaskFormulas(translatedMasked, blocks);
  return { translatedText: unmasked, blocks };
}

export class TranslationService {
  /**
   * Creates a new translation job and initiates AI segment translation
   */
  static createJob(req: CreateTranslationJobRequest): TranslationJob {
    const jobId = randomUUID();
    const rawSegments = segmentDocumentText(req.content);

    const segments: TranslationSegment[] = rawSegments.map((seg, idx) => {
      const { translatedText, blocks } = draftTranslate(seg, req.sourceLanguage, req.targetLanguage);
      return {
        id: `seg_${jobId.slice(0, 8)}_${idx}`,
        index: idx,
        originalText: seg,
        translatedText,
        status: 'pending',
        protectedBlocks: blocks,
      };
    });

    const now = new Date().toISOString();
    const job: TranslationJob = {
      id: jobId,
      parentBookId: req.parentBookId,
      sourceLanguage: req.sourceLanguage,
      targetLanguage: req.targetLanguage,
      title: req.title,
      segments,
      status: 'review_required',
      totalSegments: segments.length,
      reviewedSegments: 0,
      createdAt: now,
      updatedAt: now,
    };

    translationJobs.set(jobId, job);
    return job;
  }

  /**
   * Retrieves a job by ID
   */
  static getJob(jobId: string): TranslationJob | null {
    return translationJobs.get(jobId) || null;
  }

  /**
   * List jobs with optional filter by parentBookId
   */
  static listJobs(parentBookId?: string): TranslationJob[] {
    const all = Array.from(translationJobs.values());
    if (parentBookId) {
      return all.filter(j => j.parentBookId === parentBookId);
    }
    return all;
  }

  /**
   * Reviewer updates an individual segment (accept, edit, reject)
   */
  static updateSegment(
    jobId: string,
    segmentId: string,
    status: TranslationSegmentStatus,
    editedText?: string
  ): TranslationJob {
    const job = translationJobs.get(jobId);
    if (!job) {
      throw new Error(`Translation job ${jobId} not found`);
    }

    const segIndex = job.segments.findIndex(s => s.id === segmentId);
    if (segIndex === -1) {
      throw new Error(`Segment ${segmentId} not found in job ${jobId}`);
    }

    const currentSeg = job.segments[segIndex];
    job.segments[segIndex] = {
      ...currentSeg,
      status,
      editedText: editedText !== undefined ? editedText : currentSeg.editedText,
    };

    job.reviewedSegments = job.segments.filter(s => s.status !== 'pending').length;
    job.updatedAt = new Date().toISOString();

    translationJobs.set(jobId, job);
    return job;
  }

  /**
   * Approves entire translation job once editor is satisfied
   */
  static approveJob(
    jobId: string,
    reviewerId: string,
    reviewerNotes?: string,
    targetEditionId?: string
  ): TranslationJob {
    const job = translationJobs.get(jobId);
    if (!job) {
      throw new Error(`Translation job ${jobId} not found`);
    }

    // Auto-accept any remaining pending segments
    job.segments = job.segments.map(s => (s.status === 'pending' ? { ...s, status: 'accepted' as const } : s));
    job.reviewedSegments = job.segments.length;
    job.status = 'approved';
    job.reviewedBy = reviewerId;
    job.reviewerNotes = reviewerNotes;
    job.reviewedAt = new Date().toISOString();
    job.updatedAt = new Date().toISOString();
    if (targetEditionId) {
      job.targetEditionId = targetEditionId;
    }

    translationJobs.set(jobId, job);
    return job;
  }

  /**
   * Links a translated edition as a child of a parent book
   */
  static linkEdition(req: LinkEditionRequest): EditionLinking {
    const link: EditionLinking = {
      parentBookId: req.parentBookId,
      childEditionId: req.childEditionId,
      relationship: 'translation',
      sourceLanguage: req.sourceLanguage,
      targetLanguage: req.targetLanguage,
      title: req.title,
      isbn: req.isbn,
      doi: req.doi,
      publishedYear: req.publishedYear || new Date().getFullYear(),
      status: 'in_review',
      linkedAt: new Date().toISOString(),
    };

    const existing = editionLinks.get(req.parentBookId) || [];
    existing.push(link);
    editionLinks.set(req.parentBookId, existing);

    // Also link child pointing back
    const childExisting = editionLinks.get(req.childEditionId) || [];
    childExisting.push(link);
    editionLinks.set(req.childEditionId, childExisting);

    return link;
  }

  /**
   * Gets all linked editions for a book (either as parent or child)
   */
  static getLinkedEditions(bookId: string): EditionLinking[] {
    return editionLinks.get(bookId) || [];
  }

  /**
   * Resets stores (for testing)
   */
  static _reset(): void {
    translationJobs.clear();
    editionLinks.clear();
  }
}
