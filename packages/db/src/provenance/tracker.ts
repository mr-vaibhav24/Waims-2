import {
  type ProvenanceOrigin,
  type ProvenanceSpan,
  type ProvenanceMetrics,
  type ProvenanceDocument,
} from '@waims/types';
import { randomUUID } from 'node:crypto';

// In-memory document provenance store
const documentStore = new Map<string, ProvenanceDocument>();

export class ProvenanceTracker {
  /**
   * Initializes a new document with all-human baseline text
   */
  static initialize(docId: string, initialText: string): ProvenanceDocument {
    const now = new Date().toISOString();
    const len = initialText.length;

    const initialSpan: ProvenanceSpan = {
      id: `span_${randomUUID().slice(0, 8)}`,
      start: 0,
      end: len,
      origin: 'human',
      timestamp: now,
    };

    const doc: ProvenanceDocument = {
      id: `prov_${randomUUID().slice(0, 8)}`,
      documentId: docId,
      fullText: initialText,
      spans: len > 0 ? [initialSpan] : [],
      metrics: this.calculateMetrics(initialText, len > 0 ? [initialSpan] : []),
      lastUpdated: now,
    };

    documentStore.set(docId, doc);
    return doc;
  }

  /**
   * Retrieves a document provenance state
   */
  static getDocument(docId: string): ProvenanceDocument | null {
    return documentStore.get(docId) || null;
  }

  /**
   * Merges contiguous adjacent spans sharing identical origin and metadata
   */
  static mergeContiguousSpans(spans: ProvenanceSpan[]): ProvenanceSpan[] {
    if (spans.length <= 1) return spans;

    const sorted = [...spans].sort((a, b) => a.start - b.start);
    const merged: ProvenanceSpan[] = [];

    for (const span of sorted) {
      if (span.end <= span.start) continue; // discard empty spans

      if (merged.length === 0) {
        merged.push({ ...span });
        continue;
      }

      const prev = merged[merged.length - 1];
      if (prev.end === span.start && prev.origin === span.origin && prev.model === span.model) {
        // Extend previous span
        prev.end = span.end;
      } else {
        merged.push({ ...span });
      }
    }

    return merged;
  }

  /**
   * Applies an edit (insertion, replacement, or deletion) to the document
   * and updates span offsets and provenance tags accordingly.
   */
  static applyEdit(
    docId: string,
    start: number,
    end: number,
    newText: string,
    origin: ProvenanceOrigin,
    metadata?: { model?: string; promptId?: string }
  ): ProvenanceDocument {
    let doc = documentStore.get(docId);
    if (!doc) {
      doc = this.initialize(docId, '');
    }

    const currentText = doc.fullText;
    const clampedStart = Math.max(0, Math.min(start, currentText.length));
    const clampedEnd = Math.max(clampedStart, Math.min(end, currentText.length));

    // Form new full text
    const updatedFullText =
      currentText.slice(0, clampedStart) + newText + currentText.slice(clampedEnd);

    const delta = newText.length - (clampedEnd - clampedStart);
    const newSpans: ProvenanceSpan[] = [];

    // Slice and adjust existing spans
    for (const span of doc.spans) {
      // Completely before edit
      if (span.end <= clampedStart) {
        newSpans.push(span);
      }
      // Completely after edit
      else if (span.start >= clampedEnd) {
        newSpans.push({
          ...span,
          start: span.start + delta,
          end: span.end + delta,
        });
      }
      // Overlaps edit boundary
      else {
        // Left side intact
        if (span.start < clampedStart) {
          newSpans.push({
            ...span,
            end: clampedStart,
          });
        }
        // Right side intact
        if (span.end > clampedEnd) {
          newSpans.push({
            ...span,
            start: clampedEnd + delta,
            end: span.end + delta,
          });
        }
      }
    }

    // Insert new span if replacement text is not empty
    if (newText.length > 0) {
      newSpans.push({
        id: `span_${randomUUID().slice(0, 8)}`,
        start: clampedStart,
        end: clampedStart + newText.length,
        origin,
        model: metadata?.model,
        promptId: metadata?.promptId,
        timestamp: new Date().toISOString(),
      });
    }

    const mergedSpans = this.mergeContiguousSpans(newSpans);
    const metrics = this.calculateMetrics(updatedFullText, mergedSpans);

    const updatedDoc: ProvenanceDocument = {
      ...doc,
      fullText: updatedFullText,
      spans: mergedSpans,
      metrics,
      lastUpdated: new Date().toISOString(),
    };

    documentStore.set(docId, updatedDoc);
    return updatedDoc;
  }

  /**
   * Computes character counts per origin and generates AI disclosure
   */
  static calculateMetrics(text: string, spans: ProvenanceSpan[]): ProvenanceMetrics {
    const totalChars = text.length;
    let humanChars = 0;
    let aiChars = 0;
    let aiEditedChars = 0;
    const modelsUsed = new Set<string>();

    for (const s of spans) {
      const len = s.end - s.start;
      if (s.origin === 'human') {
        humanChars += len;
      } else if (s.origin === 'ai_generated') {
        aiChars += len;
        if (s.model) modelsUsed.add(s.model);
      } else if (s.origin === 'ai_edited_human') {
        aiEditedChars += len;
        if (s.model) modelsUsed.add(s.model);
      }
    }

    const aiTotal = aiChars + aiEditedChars;
    const aiPercentage =
      totalChars > 0 ? Math.round((aiTotal / totalChars) * 1000) / 10 : 0;

    const modelsList = modelsUsed.size > 0 ? Array.from(modelsUsed).join(', ') : 'AI Writing Gateway (Claude 3.5 Sonnet / Llama 3.3)';

    const disclosureStatement =
      aiPercentage === 0
        ? 'AI Disclosure (COPE/ICMJE Compliant): The author(s) confirm that no generative AI or artificial intelligence writing assistants were used in the composition, structuring, or drafting of this manuscript.'
        : `AI Disclosure (COPE/ICMJE Compliant): During the preparation of this manuscript, the author(s) utilized ${modelsList} for textual enhancement, drafting, and clarity adjustments. AI-assisted text accounts for ${aiPercentage}% (${aiTotal} of ${totalChars} characters) of the final document. The author(s) reviewed and revised all generated text and assume full responsibility for the manuscript's integrity and intellectual accuracy.`;

    return {
      totalChars,
      humanChars,
      aiChars,
      aiEditedChars,
      aiPercentage,
      disclosureStatement,
    };
  }

  /**
   * Testing reset helper
   */
  static _reset(): void {
    documentStore.clear();
  }
}
