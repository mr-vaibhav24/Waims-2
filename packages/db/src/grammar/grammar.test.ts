import { describe, it, expect, beforeEach } from 'vitest';
import { GrammarService, defaultHunspellHindi } from './index';

describe('Bilingual Grammar & Spell Checker (English + Hindi)', () => {
  beforeEach(() => {
    GrammarService._reset();
  });

  it('detects language accurately based on script density', () => {
    expect(GrammarService.detectLanguage('This is standard academic English text.')).toBe('en');
    expect(GrammarService.detectLanguage('यह शोध पत्र हिंदी भाषा में लिखा गया है।')).toBe('hi');
  });

  it('detects English grammar, subject-verb agreement, and duplicate words', () => {
    const text = 'In this paper, the the methodology is explained. The author do not agree .';
    const report = GrammarService.checkText({ text, language: 'en' });

    expect(report.language).toBe('en');
    expect(report.totalIssues).toBeGreaterThanOrEqual(3);

    const ruleIds = report.issues.map(i => i.ruleId);
    expect(ruleIds).toContain('EN_DUPLICATE_WORD');
    expect(ruleIds).toContain('EN_SVA_DO_NOT');
    expect(ruleIds).toContain('EN_SPACE_BEFORE_PUNCTUATION');

    const sva = report.issues.find(i => i.ruleId === 'EN_SVA_DO_NOT');
    expect(sva?.replacements[0]).toBe('The author does not');
  });

  it('detects Hindi spelling errors and provides candidate corrections', () => {
    const text = 'पुस्तक की प्रस्तावनाा में पर्यावरन और साहित्‍य पर चर्चा है।';
    const report = GrammarService.checkText({ text, language: 'hi' });

    expect(report.language).toBe('hi');
    const spellingErrors = report.issues.filter(i => i.type === 'spelling');
    expect(spellingErrors.length).toBeGreaterThanOrEqual(2);

    const pError = spellingErrors.find(i => i.replacements.includes('प्रस्तावना'));
    expect(pError).toBeDefined();
    expect(pError?.replacements[0]).toBe('प्रस्तावना');
  });

  it('detects Hindi grammatical gender, number, and honorific disagreement', () => {
    const text = 'लड़का लिख रही है। लड़के पढ़ता है। गांधीजी देश के नेता था।';
    const report = GrammarService.checkText({ text, language: 'hi' });

    expect(report.language).toBe('hi');
    const ruleIds = report.issues.map(i => i.ruleId);
    expect(ruleIds).toContain('HI_GENDER_VERB_MASC');
    expect(ruleIds).toContain('HI_NUMBER_VERB_PLURAL');
    expect(ruleIds).toContain('HI_HONORIFIC_PLURAL');

    const genderIssue = report.issues.find(i => i.ruleId === 'HI_GENDER_VERB_MASC');
    expect(genderIssue?.replacements[0]).toBe('लड़का लिख रहा है');
  });

  it('respects user personal ignored words list', () => {
    const text = 'अध्याय की प्रस्तावनाा में विवरण है।';
    // Without ignore
    const res1 = GrammarService.checkText({ text, language: 'hi' });
    expect(res1.totalIssues).toBe(1);

    // Add to ignore list
    GrammarService.ignoreWord('user_123', 'प्रस्तावनाा');
    const res2 = GrammarService.checkText({ text, language: 'hi' }, 'user_123');
    expect(res2.totalIssues).toBe(0);
  });

  describe('P2-T09b Hunspell hi_IN Dictionary & Morphological Inflections', () => {
    it('recognizes inflected Hindi words through Hunspell affix rules', () => {
      // Nominal inflections (plural & oblique)
      expect(defaultHunspellHindi.isValidWord('किताबें')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('किताबों')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('लड़के')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('लड़कियों')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('अध्यायों')).toBe(true);

      // Verbal inflections
      expect(defaultHunspellHindi.isValidWord('करता')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('करती')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('करते')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('करेगा')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('करेंगे')).toBe(true);

      // Adjectival inflections
      expect(defaultHunspellHindi.isValidWord('अच्छे')).toBe(true);
      expect(defaultHunspellHindi.isValidWord('अच्छी')).toBe(true);
    });

    it('does not falsely flag inflected Hindi words in sentences', () => {
      const sentence = 'छात्र पुस्तकालयों में पुस्तकें और पत्रिकाएं पढ़ते हैं।';
      const report = GrammarService.checkText({ text: sentence, language: 'hi' });
      const spellErrors = report.issues.filter(i => i.type === 'spelling');
      expect(spellErrors.length).toBe(0);
    });
  });

  describe('Workplan 3b: Hunspell en_IN / en_US In-Process English Spelling Fallback', () => {
    it('catches 20 common English misspellings with accurate corrections when worker is offline', () => {
      const cases: Array<[string, string]> = [
        ['recieve', 'receive'],
        ['sentense', 'sentence'],
        ['seperate', 'separate'],
        ['definately', 'definitely'],
        ['occured', 'occurred'],
        ['untill', 'until'],
        ['accomodate', 'accommodate'],
        ['beleive', 'believe'],
        ['goverment', 'government'],
        ['enviroment', 'environment'],
        ['grammer', 'grammar'],
        ['langauge', 'language'],
        ['teh', 'the'],
        ['writting', 'writing'],
        ['independant', 'independent'],
        ['knowlege', 'knowledge'],
        ['neccessary', 'necessary'],
        ['reccomend', 'recommend'],
        ['sucessful', 'successful'],
        ['commitee', 'committee'],
      ];

      for (const [typo, expected] of cases) {
        const report = GrammarService.checkText({
          text: `This academic text contains ${typo} here.`,
          language: 'en',
        });
        const match = report.issues.find(
          (i) => i.type === 'spelling' && i.replacements.includes(expected)
        );
        expect(match, `Expected '${typo}' to suggest '${expected}'`).toBeDefined();
      }
    });

    it('accepts valid en_IN and en_US spellings without false positives', () => {
      const text =
        'The committee will analyse and analyze colour and color behaviour in this academic monograph.';
      const report = GrammarService.checkText({ text, language: 'en' });
      const spellErrors = report.issues.filter((i) => i.type === 'spelling');
      expect(spellErrors).toHaveLength(0);
    });
  });
});


