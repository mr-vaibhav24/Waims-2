import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';
import { PeriodicalSchema, PeriodicalIssueSchema, CallForPapersSchema } from '@waims/types';

describe('P7-T09 Journal, Periodicals & Calls for Papers', () => {
  beforeEach(() => {
    defaultScreenApisStore.ensureSeeded();
  });

  it('retrieves official peer-reviewed periodicals with valid ISSNs', () => {
    const periodicals = defaultScreenApisStore.getPeriodicals();
    expect(periodicals.length).toBeGreaterThanOrEqual(3);

    for (const p of periodicals) {
      const parsed = PeriodicalSchema.safeParse(p);
      expect(parsed.success).toBe(true);
      expect(p.issn).toMatch(/^\d{4}-\d{3}[\dX]$/);
      expect(p.editorialBoard.length).toBeGreaterThan(0);
    }
  });

  it('retrieves issue archive linked to specific journal with volume and number', () => {
    const issues = defaultScreenApisStore.getPeriodicalIssues('journal-indic-linguistics');
    expect(issues.length).toBeGreaterThanOrEqual(3);

    const first = issues[0];
    const parsed = PeriodicalIssueSchema.safeParse(first);
    expect(parsed.success).toBe(true);
    expect(first.volume).toBe(4);
    expect(first.issueNumber).toBe(1);
    expect(first.title).toContain('Devanagari Speech Processing');
  });

  it('retrieves and adds active Calls for Papers (CFP) with topics and deadlines', () => {
    const cfps = defaultScreenApisStore.getCallForPapers('journal-indic-linguistics');
    expect(cfps.length).toBeGreaterThanOrEqual(1);

    const first = cfps[0];
    const parsed = CallForPapersSchema.safeParse(first);
    expect(parsed.success).toBe(true);
    expect(first.status).toBe('open');
    expect(first.topics.length).toBeGreaterThanOrEqual(2);

    const allCfps = defaultScreenApisStore.getAllCallForPapers();
    expect(allCfps.length).toBeGreaterThanOrEqual(3);
    expect(allCfps[0].periodicalTitle).toBeDefined();
    expect(allCfps[0].issn).toBeDefined();
  });
});
