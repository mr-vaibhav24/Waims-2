import { describe, it, expect } from 'vitest';
import { runLinkChecker } from '../../../scripts/qa-link-checker.mjs';
import { runStructuredDataValidation, StructuredDataValidator } from '../../../scripts/qa-structured-data-validator.mjs';
import { runPhaseRegression } from '../../../scripts/qa-phase-regression.mjs';

describe('Task S15 QA Automation Suite', () => {
  it('P1-T13-S6: link checker resolves all critical public and policy routes in offline mode', async () => {
    const linkResults = await runLinkChecker({ offline: true });
    expect(linkResults.totalChecked).toBeGreaterThanOrEqual(20);
    expect(linkResults.failed).toBe(0);
    expect(linkResults.passed).toBe(linkResults.totalChecked);
  });

  it('P1-T14-S6: structured data validator verifies Schema.org conformance for all entity types', async () => {
    const summary = await runStructuredDataValidation();
    expect(summary.totalSuites).toBe(5);
    expect(summary.failed).toBe(0);
    expect(summary.passed).toBe(5);
  });

  it('P1-T14-S6: structured data validator catches invalid or missing schema invariants', () => {
    const validator = new StructuredDataValidator();
    const badBook = {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: '',
      author: [],
      isbn: 'invalid-isbn-123'
    };
    const valid = validator.validateBook(badBook);
    expect(valid).toBe(false);
    expect(validator.errors.length).toBeGreaterThanOrEqual(2);
    expect(validator.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it('Multi-Phase Regression Packs (P1, P2, P3, P5, P6, P7): validates all phase invariants', async () => {
    const regResults = await runPhaseRegression();
    expect(regResults.totalPacks).toBe(6);
    expect(regResults.allPassed).toBe(true);
    expect(regResults.totalPassed).toBe(regResults.totalChecks);

    // Verify Phase 3 paywall security pack specifically
    const p3Pack = regResults.packs.find((p: any) => p.ticket === 'P3-T10');
    expect(p3Pack).toBeDefined();
    expect(p3Pack?.passed).toBe(true);

    // Verify Phase 7 RAG + API security pack specifically
    const p7Pack = regResults.packs.find((p: any) => p.ticket === 'P7-T10');
    expect(p7Pack).toBeDefined();
    expect(p7Pack?.passed).toBe(true);
  });
});

