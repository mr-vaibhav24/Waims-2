import fs from 'node:fs';
import path from 'node:path';
import type { HunspellAffixRule } from './hunspell';

/**
 * Curated high-frequency English misspellings (en_IN / en_US) for instant,
 * zero-false-positive correction when the worker LanguageTool/Hunspell service is offline.
 */
export const COMMON_ENGLISH_MISSPELLINGS: Record<string, string> = {
  recieve: 'receive',
  recieved: 'received',
  recieving: 'receiving',
  sentense: 'sentence',
  sentenses: 'sentences',
  seperate: 'separate',
  seperated: 'separated',
  seperately: 'separately',
  definately: 'definitely',
  definitly: 'definitely',
  occured: 'occurred',
  occuring: 'occurring',
  occurence: 'occurrence',
  untill: 'until',
  accomodate: 'accommodate',
  accomodation: 'accommodation',
  beleive: 'believe',
  beleived: 'believed',
  goverment: 'government',
  goverments: 'governments',
  enviroment: 'environment',
  enviromental: 'environmental',
  grammer: 'grammar',
  langauge: 'language',
  teh: 'the',
  writting: 'writing',
  independant: 'independent',
  independantly: 'independently',
  knowlege: 'knowledge',
  neccessary: 'necessary',
  necesary: 'necessary',
  reccomend: 'recommend',
  recomend: 'recommend',
  reccomended: 'recommended',
  sucessful: 'successful',
  succesful: 'successful',
  sucess: 'success',
  arguement: 'argument',
  arguements: 'arguments',
  calender: 'calendar',
  commitee: 'committee',
  committe: 'committee',
  existance: 'existence',
  persistant: 'persistent',
  priviledge: 'privilege',
  publically: 'publicly',
  refered: 'referred',
  tommorow: 'tomorrow',
  tomorow: 'tomorrow',
  acheive: 'achieve',
  acheived: 'achieved',
  begining: 'beginning',
  buisness: 'business',
  collegue: 'colleague',
  concious: 'conscious',
  diffrent: 'different',
  embarass: 'embarrass',
  exagerate: 'exaggerate',
  foriegn: 'foreign',
  fourty: 'forty',
  freind: 'friend',
  guarentee: 'guarantee',
  happend: 'happened',
  immediatly: 'immediately',
  intresting: 'interesting',
  judgemental: 'judgmental',
  liason: 'liaison',
  maintainance: 'maintenance',
  millenium: 'millennium',
  mispell: 'misspell',
  noticable: 'noticeable',
  paralell: 'parallel',
  peice: 'piece',
  posession: 'possession',
  prefered: 'preferred',
  pronounciation: 'pronunciation',
  realy: 'really',
  relevent: 'relevant',
  rember: 'remember',
  rythm: 'rhythm',
  scedule: 'schedule',
  similiar: 'similar',
  sincerly: 'sincerely',
  speach: 'speech',
  studing: 'studying',
  thier: 'their',
  truely: 'truly',
  unfortunatly: 'unfortunately',
  usally: 'usually',
  wierd: 'weird',
  writted: 'written',
  manuscipt: 'manuscript',
  publisheing: 'publishing',
  reasearch: 'research',
  methadology: 'methodology',
  analisys: 'analysis',
  conclution: 'conclusion',
  introdution: 'introduction',
};

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function matchCasing(source: string, replacement: string): string {
  if (!source || !replacement) return replacement;
  if (source === source.toUpperCase() && source.length > 1) return replacement.toUpperCase();
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export class HunspellEnglishDictionary {
  private readonly affixRules = new Map<string, HunspellAffixRule[]>();
  private readonly expandedVocab = new Set<string>();

  constructor() {
    this.loadDictionaryFiles();
    for (const correct of Object.values(COMMON_ENGLISH_MISSPELLINGS)) {
      this.expandedVocab.add(correct.toLowerCase());
    }
  }

  private loadDictionaryFiles(): void {
    const dictDir = path.join(__dirname, 'dictionaries');
    const affPath = path.join(dictDir, 'en_IN.aff');
    const dicPath = path.join(dictDir, 'en_IN.dic');

    if (fs.existsSync(affPath)) {
      try {
        const affContent = fs.readFileSync(affPath, 'utf-8');
        for (const line of affContent.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const parts = trimmed.split(/\s+/);
          if (parts[0] === 'SFX' && parts.length >= 5) {
            const flag = parts[1];
            const strip = parts[2] === '0' ? '' : parts[2];
            const add = parts[3] === '0' ? '' : parts[3];
            const condition = parts[4];
            const rules = this.affixRules.get(flag) || [];
            rules.push({ flag, strip, add, condition });
            this.affixRules.set(flag, rules);
          }
        }
      } catch {
        // Fallback gracefully
      }
    }

    if (fs.existsSync(dicPath)) {
      try {
        const dicContent = fs.readFileSync(dicPath, 'utf-8');
        let first = true;
        for (const line of dicContent.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          if (first && /^\d+$/.test(trimmed)) {
            first = false;
            continue;
          }
          first = false;

          let word = trimmed;
          let flags: string[] = [];
          if (trimmed.includes('/')) {
            const parts = trimmed.split('/');
            word = parts[0].trim();
            flags = parts.slice(1).join('').trim().split('');
          }
          if (!word) continue;

          const lower = word.toLowerCase();
          this.expandedVocab.add(lower);
          for (const flag of flags) {
            const rules = this.affixRules.get(flag) || [];
            for (const rule of rules) {
              const derived = this.applySuffixRule(lower, rule);
              if (derived) this.expandedVocab.add(derived);
            }
          }
        }
      } catch {
        // Fallback gracefully
      }
    }
  }

  private applySuffixRule(stem: string, rule: HunspellAffixRule): string | null {
    if (rule.strip && !stem.endsWith(rule.strip)) return null;
    if (rule.condition !== '.') {
      try {
        // nosemgrep: detect-non-literal-regexp -- pattern comes from the bundled en_IN.aff dictionary we ship, never from user input
        if (!new RegExp(`${rule.condition}$`).test(stem)) return null;
      } catch {
        return null;
      }
    }
    const base = rule.strip ? stem.slice(0, -rule.strip.length) : stem;
    return base + rule.add;
  }

  public isValidWord(word: string): boolean {
    const clean = word.trim().toLowerCase();
    if (!clean || clean.length <= 1) return true;
    if (COMMON_ENGLISH_MISSPELLINGS[clean]) return false;
    return this.expandedVocab.has(clean);
  }

  /**
   * Returns spelling correction candidates if the word is a known misspelling or
   * a close edit-distance typo (distance <= 2) of a dictionary word.
   */
  public suggest(word: string, maxSuggestions = 3): string[] {
    const clean = word.trim().toLowerCase();
    if (!clean || clean.length <= 2) return [];

    const direct = COMMON_ENGLISH_MISSPELLINGS[clean];
    if (direct) {
      return [matchCasing(word, direct)];
    }

    if (this.expandedVocab.has(clean)) return [];

    const scored: Array<{ word: string; dist: number }> = [];
    for (const candidate of this.expandedVocab) {
      if (Math.abs(candidate.length - clean.length) > 2) continue;
      if (candidate[0] !== clean[0] && candidate[1] !== clean[0]) continue;
      const d = damerauLevenshtein(clean, candidate);
      if (d <= 2) {
        scored.push({ word: candidate, dist: d });
      }
    }

    scored.sort((a, b) => a.dist - b.dist || a.word.localeCompare(b.word));
    return scored.slice(0, maxSuggestions).map((s) => matchCasing(word, s.word));
  }

  public checkMisspelling(word: string): string[] | null {
    const clean = word.trim().toLowerCase();
    if (!clean || clean.length <= 2) return null;
    if (COMMON_ENGLISH_MISSPELLINGS[clean]) {
      return [matchCasing(word, COMMON_ENGLISH_MISSPELLINGS[clean])];
    }
    if (this.expandedVocab.has(clean)) return null;
    // Flag close edit-distance=1 typos of dictionary vocabulary to avoid flagging unknown domain/proper nouns
    const suggestions: string[] = [];
    for (const candidate of this.expandedVocab) {
      if (Math.abs(candidate.length - clean.length) > 1) continue;
      if (candidate.length < 4) continue;
      if (damerauLevenshtein(clean, candidate) === 1) {
        suggestions.push(matchCasing(word, candidate));
      }
    }
    return suggestions.length > 0 ? suggestions.slice(0, 3) : null;
  }
}

const g_hunspellEn = globalThis as unknown as {
  __waimsHunspellEnglish?: HunspellEnglishDictionary;
};
export const defaultHunspellEnglish: HunspellEnglishDictionary =
  (g_hunspellEn.__waimsHunspellEnglish ??= new HunspellEnglishDictionary());
