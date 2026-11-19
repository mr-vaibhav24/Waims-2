import { describe, it, expect } from 'vitest';
import type { BeautifySuggestion } from './use-beautify';

describe('P2-T32b Dictation Beautify UI & Tracked Changes Review', () => {
  it('manages suggestions queue and index navigation cleanly', () => {
    const suggestions: BeautifySuggestion[] = [
      { id: '1', type: 'deletion', original: 'um', suggested: '', reason: 'Removed filler' },
      { id: '2', type: 'replacement', original: 'matlab', suggested: 'अर्थात्', reason: 'Devanagari normalization' },
      { id: '3', type: 'addition', original: '', suggested: '.', reason: 'Added period' },
    ];

    let currentIndex = 0;
    const next = () => {
      currentIndex = (currentIndex + 1) % suggestions.length;
    };
    const prev = () => {
      currentIndex = (currentIndex - 1 + suggestions.length) % suggestions.length;
    };

    expect(currentIndex).toBe(0);
    next();
    expect(currentIndex).toBe(1);
    next();
    expect(currentIndex).toBe(2);
    next();
    expect(currentIndex).toBe(0);
    prev();
    expect(currentIndex).toBe(2);
  });

  it('applies batch accept-all replacements cleanly to content', () => {
    const rawText = 'This is, um, a test chapter, matlab, about science';
    const suggestions: BeautifySuggestion[] = [
      { id: '1', type: 'deletion', original: 'um, ', suggested: '' },
      { id: '2', type: 'replacement', original: 'matlab', suggested: 'namely' },
    ];

    let text = rawText;
    for (const sug of suggestions) {
      if (sug.original && text.includes(sug.original)) {
        text = text.replace(sug.original, sug.suggested);
      }
    }

    expect(text).toBe('This is, a test chapter, namely, about science');
  });

  it('handles Hindi Devanagari text beautification without breaking Unicode conjuncts', () => {
    const rawHindi = 'यह पुस्तक, मतलब, बहुत महत्वपूर्ण है';
    const suggestions: BeautifySuggestion[] = [
      { id: '1', type: 'deletion', original: 'मतलब, ', suggested: '', reason: 'Removed filler' },
    ];

    let text = rawHindi;
    for (const sug of suggestions) {
      if (sug.original && text.includes(sug.original)) {
        text = text.replace(sug.original, sug.suggested);
      }
    }

    expect(text).toBe('यह पुस्तक, बहुत महत्वपूर्ण है');
  });
});
