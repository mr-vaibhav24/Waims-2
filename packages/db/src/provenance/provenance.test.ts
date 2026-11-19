import { describe, it, expect, beforeEach } from 'vitest';
import { ProvenanceTracker, AIWritingAssistant } from './index';

describe('Provenance Tracking & AI Writing Assistant', () => {
  beforeEach(() => {
    ProvenanceTracker._reset();
  });

  it('initializes document with all-human origin baseline and 0% AI', () => {
    const text = 'This is an original human written paragraph for a monograph.';
    const doc = ProvenanceTracker.initialize('doc_001', text);

    expect(doc.fullText).toBe(text);
    expect(doc.spans.length).toBe(1);
    expect(doc.spans[0].origin).toBe('human');
    expect(doc.metrics.aiPercentage).toBe(0);
    expect(doc.metrics.disclosureStatement).toContain('no generative AI');
  });

  it('tracks character offsets and updates AI percentage when suggestion is applied', () => {
    const original = 'Introduction: Quantum mechanics explains microscopic physics.';
    ProvenanceTracker.initialize('doc_002', original);

    // Replace "Quantum mechanics explains microscopic physics." with AI generated text
    const aiReplacement = 'Quantum electrodynamics delineates the relativistic interplay of light and matter.';
    const updated = ProvenanceTracker.applyEdit(
      'doc_002',
      14,
      original.length,
      aiReplacement,
      'ai_generated',
      { model: 'claude-3-5-sonnet' }
    );

    expect(updated.fullText).toBe(`Introduction: ${aiReplacement}`);
    expect(updated.spans.length).toBe(2);
    expect(updated.spans[0].origin).toBe('human');
    expect(updated.spans[1].origin).toBe('ai_generated');
    expect(updated.spans[1].model).toBe('claude-3-5-sonnet');
    expect(updated.metrics.aiPercentage).toBeGreaterThan(0);
    expect(updated.metrics.disclosureStatement).toContain('claude-3-5-sonnet');
    expect(updated.metrics.disclosureStatement).toContain('AI-assisted text accounts for');
  });

  it('merges contiguous spans sharing identical origin', () => {
    ProvenanceTracker.initialize('doc_003', 'AAA');

    // Append 'BBB' as human
    ProvenanceTracker.applyEdit('doc_003', 3, 3, 'BBB', 'human');
    // Append 'CCC' as human
    const step2 = ProvenanceTracker.applyEdit('doc_003', 6, 6, 'CCC', 'human');

    expect(step2.fullText).toBe('AAABBBCCC');
    expect(step2.spans.length).toBe(1);
    expect(step2.spans[0].start).toBe(0);
    expect(step2.spans[0].end).toBe(9);
    expect(step2.spans[0].origin).toBe('human');
  });

  it('generates 3 candidate suggestions for academic rewrite actions', () => {
    const res = AIWritingAssistant.generateSuggestions({
      documentId: 'doc_004',
      action: 'rephrase',
      selectedText: 'The results prove that temperature increases pressure.',
      tone: 'academic',
      variantsCount: 3,
    });

    expect(res.suggestions.length).toBe(3);
    expect(res.suggestions[0].text).toBeDefined();
    expect(res.suggestions[1].text).not.toBe(res.suggestions[0].text);
    expect(res.model).toBe('claude-3-5-sonnet');
  });

  it('transforms raw bullet thoughts into structured academic draft', () => {
    const rawNotes = 'entropy increases in isolated systems; second law of thermodynamics; statistical microstates expand';
    const res = AIWritingAssistant.generateSuggestions({
      documentId: 'doc_005',
      action: 'raw_to_draft',
      selectedText: rawNotes,
      tone: 'academic',
      variantsCount: 3,
    });

    expect(res.suggestions.length).toBe(3);
    for (const sug of res.suggestions) {
      expect(sug.text).toContain('entropy increases in isolated systems');
      expect(sug.text.split(/\s+/).length).toBeGreaterThan(15);
    }
  });

  it('R7: generateSuggestionsAsync runs in dev without paid keys and supports Ollama', async () => {
    const res = await AIWritingAssistant.generateSuggestionsAsync({
      documentId: 'doc_006',
      action: 'improve',
      selectedText: 'The experiments demonstrate consistent outcomes.',
      tone: 'academic',
      variantsCount: 3,
    });

    expect(res.suggestions.length).toBeGreaterThanOrEqual(1);
    expect(res.suggestions[0].text).toBeDefined();
    expect(res.action).toBe('improve');
  });
});
