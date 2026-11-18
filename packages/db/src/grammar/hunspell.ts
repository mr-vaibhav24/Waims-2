import fs from 'node:fs';
import path from 'node:path';

export interface HunspellAffixRule {
  flag: string;
  strip: string;
  add: string;
  condition: string;
}

export class HunspellHindiDictionary {
  private baseWords = new Map<string, Set<string>>(); // word -> flags
  private affixRules = new Map<string, HunspellAffixRule[]>();
  private expandedVocab = new Set<string>();

  constructor() {
    this.loadDictionaryFiles();
  }

  private loadDictionaryFiles(): void {
    const dictDir = path.join(__dirname, 'dictionaries');
    const affPath = path.join(dictDir, 'hi_IN.aff');
    const dicPath = path.join(dictDir, 'hi_IN.dic');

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
          let flags = new Set<string>();
          if (trimmed.includes('/')) {
            const [w, f] = trimmed.split('/', 2);
            word = w.trim();
            flags = new Set(f.trim().split(''));
          }

          if (!word) continue;
          this.baseWords.set(word, flags);
          this.expandedVocab.add(word);

          // Pre-expand common inflections
          for (const flag of flags) {
            const rules = this.affixRules.get(flag) || [];
            for (const rule of rules) {
              const derived = this.applySuffixRule(word, rule);
              if (derived) {
                this.expandedVocab.add(derived);
              }
            }
          }
        }
      } catch {
        // Fallback gracefully
      }
    }
  }

  private applySuffixRule(stem: string, rule: HunspellAffixRule): string | null {
    if (rule.strip && !stem.endsWith(rule.strip)) {
      return null;
    }
    const base = rule.strip ? stem.slice(0, stem.length - rule.strip.length) : stem;
    return base + rule.add;
  }

  public isValidWord(word: string): boolean {
    if (this.expandedVocab.has(word) || this.baseWords.has(word)) {
      return true;
    }

    // Dynamic affix rule matching
    for (const [stem, flags] of this.baseWords.entries()) {
      for (const flag of flags) {
        const rules = this.affixRules.get(flag) || [];
        for (const rule of rules) {
          if (rule.add && word.endsWith(rule.add)) {
            const candBase = word.slice(0, word.length - rule.add.length) + rule.strip;
            if (candBase === stem) {
              this.expandedVocab.add(word);
              return true;
            }
          }
        }
      }
    }

    // Check standard productive Devanagari suffixes
    const standardSuffixes = ['ों', 'ें', 'ियाँ', 'ियों', 'पूर्वक', 'ता', 'करण', 'वादी', 'वाद'];
    for (const suf of standardSuffixes) {
      if (word.endsWith(suf)) {
        const base = word.slice(0, word.length - suf.length);
        if (this.baseWords.has(base) || this.expandedVocab.has(base)) {
          return true;
        }
      }
    }

    return false;
  }

  public findCandidates(word: string): string[] {
    const candidates: Array<{ dist: number; word: string }> = [];
    for (const known of this.baseWords.keys()) {
      if (Math.abs(known.length - word.length) <= 2) {
        const dist = this.levenshtein(word, known);
        if (dist <= (word.length <= 4 ? 1 : 2)) {
          candidates.push({ dist, word: known });
        }
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates.slice(0, 3).map((c) => c.word);
  }

  private levenshtein(s1: string, s2: string): number {
    if (s1.length < s2.length) return this.levenshtein(s2, s1);
    if (s2.length === 0) return s1.length;

    let previousRow = Array.from({ length: s2.length + 1 }, (_, i) => i);
    for (let i = 0; i < s1.length; i++) {
      const currentRow = [i + 1];
      for (let j = 0; j < s2.length; j++) {
        const cost = s1[i] === s2[j] ? 0 : 1;
        currentRow.push(
          Math.min(
            currentRow[j] + 1,
            previousRow[j + 1] + 1,
            previousRow[j] + cost
          )
        );
      }
      previousRow = currentRow;
    }
    return previousRow[s2.length];
  }
}

export const defaultHunspellHindi = new HunspellHindiDictionary();

