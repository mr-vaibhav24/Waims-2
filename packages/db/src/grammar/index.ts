import {
  type GrammarIssue,
  type CheckTextRequest,
  type CheckTextResponse,
} from '@waims/types';
import { randomUUID } from 'node:crypto';
import { defaultHunspellHindi } from './hunspell';
import { defaultHunspellEnglish } from './hunspell-en';

export * from './hunspell';
export * from './hunspell-en';


// In-memory per-user ignore dictionary
const userIgnoredWords = new Map<string, Set<string>>();

const HINDI_COMMON_TYPOS: Record<string, string> = {
  प्रस्तावनाा: 'प्रस्तावना',
  विश्लषण: 'विश्लेषण',
  अध्यायन: 'अध्ययन',
  साहित्‍य: 'साहित्य',
  विद्यार्ति: 'विद्यार्थी',
  पर्यावरन: 'पर्यावरण',
  इतीहास: 'इतिहास',
  समीक्शा: 'समीक्षा',
  परिकल्पणा: 'परिकल्पना',
  विसलेषण: 'विश्लेषण',
};

const STANDARD_HINDI_VOCAB = new Set([
  'प्रस्तावना', 'निष्कर्ष', 'सारांश', 'अनुसंधान', 'विश्वविद्यालय', 'अध्याय',
  'पुस्तकालय', 'लेखक', 'प्रकाशक', 'संस्करण', 'शोध', 'कार्यप्रणाली', 'साहित्य',
  'समीक्षा', 'परिणाम', 'विश्लेषण', 'परिकल्पना', 'प्रमेय', 'उपपत्ति', 'सिद्धांत',
  'विज्ञान', 'गणित', 'भाषा', 'विद्यार्थी', 'शिक्षक', 'संस्थान', 'महाविद्यालय',
  'अध्ययन', 'विकास', 'समाज', 'इतिहास', 'राजनीति', 'अर्थशास्त्र', 'दर्शन',
  'पुस्तक', 'ग्रंथ', 'रचना', 'कवि', 'कविता', 'कहानी', 'उपन्यास', 'नाटक',
  'भारत', 'हिंदी', 'संस्कृत', 'अंग्रेजी', 'ज्ञान', 'सूचना', 'प्रौद्योगिकी',
  'पर्यावरण', 'प्रकृति', 'संस्कृति', 'परंपरा', 'विचार', 'दृष्टिकोण', 'मूल्य',
  'लड़का', 'लड़की', 'लड़के', 'लड़कियां', 'किताब', 'किताबें', 'बात', 'बातें',
  'पत्र', 'देश', 'राष्ट्रपिता', 'चर्चा', 'महात्मा', 'गांधी', 'गांधीजी',
  'है', 'हैं', 'था', 'थे', 'थी', 'थीं', 'होता', 'होती', 'होते', 'होगा', 'होगी', 'होंगे',
]);

const MAX_IGNORED_WORDS_PER_USER = 2000;

export class GrammarService {
  /**
   * Detects whether text is predominantly English or Hindi
   */
  static detectLanguage(text: string): 'en' | 'hi' {
    const devanagariMatches = text.match(/[\u0900-\u097F]/g);
    const devanagariCount = devanagariMatches ? devanagariMatches.length : 0;
    if (devanagariCount > 5 || (text.length > 0 && devanagariCount / text.length > 0.15)) {
      return 'hi';
    }
    return 'en';
  }

  /**
   * Add a word to a user's personal ignore list
   */
  /** Adds a word to the user's ignore list. Returns false when the list is full (QC: bounded). */
  static ignoreWord(userId: string, word: string): boolean {
    const set = userIgnoredWords.get(userId) || new Set<string>();
    const clean = word.trim().slice(0, 64);
    if (!clean) return false;
    if (!set.has(clean) && set.size >= MAX_IGNORED_WORDS_PER_USER) return false;
    set.add(clean);
    userIgnoredWords.set(userId, set);
    return true;
  }

  static getIgnoredWords(userId: string): string[] {
    return [...(userIgnoredWords.get(userId) ?? [])];
  }

  /**
   * Checks text for spelling, grammar, typography, and agreement issues
   */
  static checkText(req: CheckTextRequest, userId?: string): CheckTextResponse {
    const startTime = Date.now();
    const language: 'en' | 'hi' = (!req.language || req.language === 'auto') ? this.detectLanguage(req.text) : req.language;
    const issues: GrammarIssue[] = [];

    const userIgnores = userId ? userIgnoredWords.get(userId) || new Set<string>() : new Set<string>();
    const requestIgnores = new Set(req.ignoredWords || []);

    if (language === 'hi') {
      // 1. Hindi Spelling check (Hunspell hi_IN + Morphological rules)
      const devanagariWordRegex = /[\u0900-\u0963\u0970-\u097F]+/g;
      let match: RegExpExecArray | null;
      while ((match = devanagariWordRegex.exec(req.text)) !== null) {
        const word = match[0];
        const offset = match.index;
        const length = word.length;

        if (
          userIgnores.has(word) ||
          requestIgnores.has(word) ||
          STANDARD_HINDI_VOCAB.has(word) ||
          defaultHunspellHindi.isValidWord(word)
        ) {
          continue;
        }

        if (HINDI_COMMON_TYPOS[word]) {
          const replacement = HINDI_COMMON_TYPOS[word];
          issues.push({
            id: `sp_hi_${randomUUID().slice(0, 8)}`,
            message: `वर्तनी त्रुटि: '${word}' अशुद्ध वर्तनी है।`,
            shortMessage: 'वर्तनी अशुद्धि',
            offset,
            length,
            type: 'spelling',
            severity: 'error',
            ruleId: 'HINDI_SPELL_ERROR',
            replacements: [replacement],
            context: {
              text: req.text.slice(Math.max(0, offset - 15), Math.min(req.text.length, offset + length + 15)),
              offset,
              length,
            },
            language: 'hi',
          });
        } else {
          const candidates = defaultHunspellHindi.findCandidates(word);
          issues.push({
            id: `sp_hi_${randomUUID().slice(0, 8)}`,
            message: `'${word}' Hunspell hi_IN शब्दकोश में नहीं है।`,
            shortMessage: 'अपरिचित शब्द',
            offset,
            length,
            type: 'spelling',
            severity: 'info',
            ruleId: 'HINDI_UNKNOWN_WORD',
            replacements: candidates,
            context: {
              text: req.text.slice(Math.max(0, offset - 15), Math.min(req.text.length, offset + length + 15)),
              offset,
              length,
            },
            language: 'hi',
          });
        }
      }

      // 2. Hindi Grammar rules (gender, number, honorifics)
      const grammarRules = [
        {
          regex: /(?:^|\s)(लड़का|छात्र|लेखक|वैज्ञानिक|पुरुष)\s+(जा|खा|लिख|पढ़|खेल|कर)\s+रही\s+है(?=$|\s|[।,\.\?!])/g,
          ruleId: 'HI_GENDER_VERB_MASC',
          message: 'लिंग अशुद्धि: पुल्लिंग कर्ता के साथ स्त्रीलिंग क्रिया का प्रयोग हुआ है।',
          repl: (m: RegExpExecArray) => `${m[1]} ${m[2]} रहा है`,
        },
        {
          regex: /(?:^|\s)(लड़की|छात्रा|लेखिका|महिला)\s+(जा|खा|लिख|पढ़|खेल|कर)\s+रहा\s+है(?=$|\s|[।,\.\?!])/g,
          ruleId: 'HI_GENDER_VERB_FEM',
          message: 'लिंग अशुद्धि: स्त्रीलिंग कर्ता के साथ पुल्लिंग क्रिया का प्रयोग हुआ है।',
          repl: (m: RegExpExecArray) => `${m[1]} ${m[2]} रही है`,
        },
        {
          regex: /(?:^|\s)(लड़के|छात्रगण|विद्यार्थीगण|लोग)\s+(जाता|खाता|लिखता|पढ़ता|खेलता|करता)\s+है(?=$|\s|[।,\.\?!])/g,
          ruleId: 'HI_NUMBER_VERB_PLURAL',
          message: 'वचन अशुद्धि: बहुवचन कर्ता के साथ एकवचन क्रिया का प्रयोग हुआ है।',
          repl: (m: RegExpExecArray) => `${m[1]} ${m[2].replace('ता', 'ते')} हैं`,
        },
        {
          regex: /(?:^|\s)([A-Za-z\u0900-\u097F]+जी|गुरुजी|पिताजी|माताजी|आचार्यजी)\s+(.*?)\s+था(?=$|\s|[।,\.\?!])/g,
          ruleId: 'HI_HONORIFIC_PLURAL',
          message: "आदरार्थक अशुद्धि: आदरणीय व्यक्ति के लिए आदरार्थक बहुवचन 'थे' का प्रयोग होना चाहिए।",
          repl: (m: RegExpExecArray) => `${m[1]} ${m[2]} थे`,
        },
      ];

      for (const rule of grammarRules) {
        let gMatch: RegExpExecArray | null;
        while ((gMatch = rule.regex.exec(req.text)) !== null) {
          let offset = gMatch.index;
          let matchedStr = gMatch[0];
          if (matchedStr.startsWith(' ')) {
            offset += 1;
            matchedStr = matchedStr.slice(1);
          }
          const length = matchedStr.length;
          issues.push({
            id: `gr_hi_${randomUUID().slice(0, 8)}`,
            message: rule.message,
            shortMessage: 'व्याकरण अशुद्धि',
            offset,
            length,
            type: 'agreement',
            severity: 'error',
            ruleId: rule.ruleId,
            replacements: [rule.repl(gMatch)],
            context: {
              text: req.text.slice(Math.max(0, offset - 15), Math.min(req.text.length, offset + length + 15)),
              offset,
              length,
            },
            language: 'hi',
          });
        }
      }
    } else {
      // 1. English Spelling check (Hunspell en_IN / en_US in-process fallback)
      const englishWordRegex = /\b[A-Za-z]{3,}\b/g;
      let wMatch: RegExpExecArray | null;
      while ((wMatch = englishWordRegex.exec(req.text)) !== null) {
        const word = wMatch[0];
        if (
          userIgnores.has(word) ||
          userIgnores.has(word.toLowerCase()) ||
          requestIgnores.has(word) ||
          requestIgnores.has(word.toLowerCase())
        ) {
          continue;
        }
        // Skip ALL-CAPS acronyms (e.g., WAIMS, ISBN, PDF)
        if (word === word.toUpperCase() && word.length >= 2) continue;

        const suggestions = defaultHunspellEnglish.checkMisspelling(word);
        if (suggestions && suggestions.length > 0) {
          const offset = wMatch.index;
          const length = word.length;
          issues.push({
            id: `sp_en_${randomUUID().slice(0, 8)}`,
            message: `Possible spelling mistake: '${word}'. Did you mean '${suggestions[0]}'?`,
            shortMessage: 'Spelling mistake',
            offset,
            length,
            type: 'spelling',
            severity: 'error',
            ruleId: 'EN_HUNSPELL_SPELLING',
            replacements: suggestions,
            context: {
              text: req.text.slice(
                Math.max(0, offset - 15),
                Math.min(req.text.length, offset + length + 15)
              ),
              offset,
              length,
            },
            language: 'en',
          });
        }
      }

      // 2. English grammar & typography rules
      const englishRules = [
        {
          regex: /\b([a-zA-Z]+)\s+\1\b/gi,
          ruleId: 'EN_DUPLICATE_WORD',
          type: 'typography' as const,
          severity: 'error' as const,
          message: 'Repeated word: Contiguous duplicate word detected.',
          repl: (m: RegExpExecArray) => m[1],
        },
        {
          regex: /\b(he|she|it|the\s+[a-z]+)\s+do\s+not\b/gi,
          ruleId: 'EN_SVA_DO_NOT',
          type: 'agreement' as const,
          severity: 'error' as const,
          message: "Subject-verb agreement: Third-person singular requires 'does not' rather than 'do not'.",
          repl: (m: RegExpExecArray) => `${m[1]} does not`,
        },
        {
          regex: /\b(the\s+group\s+of\s+[a-z]+)\s+are\b/gi,
          ruleId: 'EN_COLLECTIVE_NOUN_SVA',
          type: 'agreement' as const,
          severity: 'error' as const,
          message: "Collective noun agreement: Singular subject 'group' takes singular verb 'is'.",
          repl: (m: RegExpExecArray) => `${m[1]} is`,
        },
        {
          regex: /(\w+)\s+([,\.;:!\?])/g,
          ruleId: 'EN_SPACE_BEFORE_PUNCTUATION',
          type: 'typography' as const,
          severity: 'warning' as const,
          message: 'Typography: Unwanted space before punctuation mark.',
          repl: (m: RegExpExecArray) => `${m[1]}${m[2]}`,
        },
      ];

      for (const rule of englishRules) {
        let eMatch: RegExpExecArray | null;
        while ((eMatch = rule.regex.exec(req.text)) !== null) {
          const offset = eMatch.index;
          const length = eMatch[0].length;
          issues.push({
            id: `gr_en_${randomUUID().slice(0, 8)}`,
            message: rule.message,
            shortMessage: rule.ruleId.replace(/_/g, ' '),
            offset,
            length,
            type: rule.type,
            severity: rule.severity,
            ruleId: rule.ruleId,
            replacements: [rule.repl(eMatch)],
            context: {
              text: req.text.slice(Math.max(0, offset - 15), Math.min(req.text.length, offset + length + 15)),
              offset,
              length,
            },
            language: 'en',
          });
        }
      }
    }

    issues.sort((a, b) => a.offset - b.offset);

    return {
      language,
      issues,
      totalIssues: issues.length,
      checkedCharacters: req.text.length,
      executionTimeMs: Math.max(1, Date.now() - startTime),
    };
  }

  static _reset(): void {
    userIgnoredWords.clear();
  }
}
