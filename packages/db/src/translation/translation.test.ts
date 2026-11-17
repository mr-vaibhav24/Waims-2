import { describe, it, expect, beforeEach } from 'vitest';
import {
  TranslationService,
  maskFormulas,
  unmaskFormulas,
  draftTranslate,
} from './index';

describe('Translation and LaTeX Formula Preservation', () => {
  beforeEach(() => {
    TranslationService._reset();
  });

  it('masks and unmasks LaTeX inline and display formulas accurately', () => {
    const text = 'Newton second law states $F = ma$ where $a = \\frac{dv}{dt}$. Further, $$\\int F dt = \\Delta p$$.';
    const { maskedText, blocks } = maskFormulas(text);

    expect(blocks.length).toBe(3);
    expect(maskedText).not.toContain('$F = ma$');
    expect(maskedText).toContain('__WAIMS_PROT_');

    const restored = unmaskFormulas(maskedText, blocks);
    expect(restored).toBe(text);
  });

  it('translates academic terms while keeping math equations intact', () => {
    const text = 'Introduction to Quantum Field Theory where $H = \\sum \\hbar \\omega$. Conclusion follows.';
    const { translatedText } = draftTranslate(text, 'en', 'hi');

    expect(translatedText).toContain('प्रस्तावना');
    expect(translatedText).toContain('निष्कर्ष');
    expect(translatedText).toContain('$H = \\sum \\hbar \\omega$');
  });

  it('creates a translation job with parsed segments', () => {
    const job = TranslationService.createJob({
      parentBookId: 'book-456',
      sourceLanguage: 'en',
      targetLanguage: 'hi',
      title: 'Advanced Thermodynamics',
      content: 'Introduction\n\nThe entropy formula is $S = k \\ln \\Omega$.\n\nConclusion',
    });

    expect(job.id).toBeDefined();
    expect(job.totalSegments).toBe(3);
    expect(job.status).toBe('review_required');
    expect(job.segments[0].status).toBe('pending');
    expect(job.segments[0].translatedText).toContain('प्रस्तावना');
    expect(job.segments[1].translatedText).toContain('$S = k \\ln \\Omega$');
  });

  it('allows editor to review, edit, and accept segments', () => {
    const job = TranslationService.createJob({
      parentBookId: 'book-456',
      sourceLanguage: 'en',
      targetLanguage: 'hi',
      title: 'Machine Learning',
      content: 'Abstract\n\nMethodology\n\nResults',
    });

    const seg0Id = job.segments[0].id;
    const seg1Id = job.segments[1].id;

    // Accept first segment
    const updated1 = TranslationService.updateSegment(job.id, seg0Id, 'accepted');
    expect(updated1.reviewedSegments).toBe(1);
    expect(updated1.segments[0].status).toBe('accepted');

    // Edit and accept second segment
    const updated2 = TranslationService.updateSegment(
      job.id,
      seg1Id,
      'edited',
      'विस्तृत शोध कार्यप्रणाली'
    );
    expect(updated2.reviewedSegments).toBe(2);
    expect(updated2.segments[1].status).toBe('edited');
    expect(updated2.segments[1].editedText).toBe('विस्तृत शोध कार्यप्रणाली');

    // Approve entire job
    const approved = TranslationService.approveJob(
      job.id,
      'editor-usr-01',
      'Translations verified against academic terminology guidelines.',
      'book-456-hi-edition'
    );
    expect(approved.status).toBe('approved');
    expect(approved.reviewedBy).toBe('editor-usr-01');
    expect(approved.targetEditionId).toBe('book-456-hi-edition');
  });

  it('links translated edition to parent publication and retrieves relationship', () => {
    const link = TranslationService.linkEdition({
      parentBookId: 'parent-physics-101',
      childEditionId: 'child-physics-101-hindi',
      sourceLanguage: 'en',
      targetLanguage: 'hi',
      title: 'भौतिकी के मूल सिद्धांत (Physics 101 Hindi Edition)',
      isbn: '978-81-923456-1-2',
      publishedYear: 2026,
    });

    expect(link.relationship).toBe('translation');
    expect(link.parentBookId).toBe('parent-physics-101');
    expect(link.childEditionId).toBe('child-physics-101-hindi');

    const parentEditions = TranslationService.getLinkedEditions('parent-physics-101');
    expect(parentEditions.length).toBe(1);
    expect(parentEditions[0].title).toContain('भौतिकी के मूल सिद्धांत');

    const childEditions = TranslationService.getLinkedEditions('child-physics-101-hindi');
    expect(childEditions.length).toBe(1);
  });
});
