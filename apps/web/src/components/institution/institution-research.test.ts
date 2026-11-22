import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';

describe('P4-T07 Institution Research Dashboard & Accreditation Exports', () => {
  const instId = 'inst-tech-university-001';

  beforeEach(() => {
    defaultScreenApisStore.clear();
  });

  it('calculates Bento research summary metrics and Qrate distribution accurately', () => {
    const { summary, publications } = defaultScreenApisStore.getInstitutionResearch(instId);

    expect(publications.length).toBeGreaterThanOrEqual(5);
    expect(summary.totalPublications).toBe(publications.length);
    expect(summary.activeScholars).toBeGreaterThanOrEqual(4);
    expect(summary.isbnCount).toBeGreaterThanOrEqual(4);
    expect(summary.doiCount).toBeGreaterThanOrEqual(4);

    // Qrate distribution
    expect(summary.qrateDistribution['A+']).toBeGreaterThanOrEqual(2);
    expect(summary.qrateDistribution['A']).toBeGreaterThanOrEqual(2);
    expect(summary.qrateDistribution['B']).toBeGreaterThanOrEqual(1);

    // Departments list
    expect(summary.departments).toContain('Computer Science & Engineering');
    expect(summary.departments).toContain('Chemical Engineering');
    expect(summary.departments).toContain('Economics & Rural Development');
  });

  it('filters publications by department and publication year', () => {
    const csOnly = defaultScreenApisStore.getInstitutionResearch(instId, {
      department: 'Computer Science & Engineering',
    });
    expect(csOnly.publications.length).toBe(2);
    expect(csOnly.publications.every((p) => p.department === 'Computer Science & Engineering')).toBe(true);

    const year2025 = defaultScreenApisStore.getInstitutionResearch(instId, {
      year: 2025,
    });
    expect(year2025.publications.every((p) => p.year === 2025)).toBe(true);
  });

  it('generates NAAC Criterion 3.4 compliant CSV report', () => {
    const naacCsv = defaultScreenApisStore.getInstitutionResearchCsv(instId, 'naac');

    expect(naacCsv).toContain('Sl No,Title of Paper / Book,Authors,Department,Year of Publication,ISBN / ISSN,Publisher,DOI / Web Link,Qrate Grade');
    expect(naacCsv).toContain('Deep Multi-lingual Sequence Models for Indic Scripts');
    expect(naacCsv).toContain('978-93-5493-102-1');
    expect(naacCsv).toContain('WAIMS Academic Press');
    expect(naacCsv).toContain('https://doi.org/10.5555/waims.2025.indic.001');
  });

  it('generates NIRF RPC compliant CSV report', () => {
    const nirfCsv = defaultScreenApisStore.getInstitutionResearchCsv(instId, 'nirf');

    expect(nirfCsv).toContain('Sl No,Title,Faculty Authors,Department,Year,Publication Type,Identifier (ISBN/DOI),Citations,Total Read Count');
    expect(nirfCsv).toContain('Nanostructured Composites for High-Efficiency Water Filtration');
    expect(nirfCsv).toContain('Chemical Engineering');
  });
});
