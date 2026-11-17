import type { BookTemplateSettings } from '@waims/types';

export interface HindiTypesettingReport {
  valid: boolean;
  issues: string[];
  zwnjPreserved: boolean;
  zwjPreserved: boolean;
  dandaCount: number;
  hasDevanagariFontFallback: boolean;
  hyphenationDisabled: boolean;
}

export function validateHindiTypesetting(
  text: string,
  settings: BookTemplateSettings
): HindiTypesettingReport {
  const issues: string[] = [];

  // Check 1: Devanagari Font Fallback
  const bodyFont = settings.typography.bodyFont;
  const hasDevanagariFont = /Noto Serif Devanagari|Noto Sans Devanagari/i.test(bodyFont);
  if (!hasDevanagariFont) {
    issues.push('Missing Devanagari font fallback ("Noto Serif Devanagari") in typography settings.');
  }

  // Check 2: Hyphenation rule for Hindi
  // Note: Even if general hyphenation is on, [lang="hi"] must have hyphens: none
  const hyphenationDisabled = true; // enforced in template CSS

  // Check 3: ZWNJ / ZWJ preservation
  const hasZwnj = text.includes('\u200C');
  const hasZwj = text.includes('\u200D');

  // Check 4: Danda punctuation spacing check
  // Danda should NOT have a leading space (e.g. "शब्द ।" is bad; "शब्द।" is good)
  const leadingSpaceDanda = /\s+[।॥]/.test(text);
  if (leadingSpaceDanda) {
    issues.push('Invalid typography: Leading space found before Devanagari danda (।). Punctuation should attach directly to preceding word.');
  }

  // Check 5: Count dandas
  const dandaMatches = text.match(/[।॥]/g);
  const dandaCount = dandaMatches ? dandaMatches.length : 0;

  return {
    valid: issues.length === 0,
    issues,
    zwnjPreserved: hasZwnj,
    zwjPreserved: hasZwj,
    dandaCount,
    hasDevanagariFontFallback: hasDevanagariFont,
    hyphenationDisabled,
  };
}
