import { describe, it, expect } from 'vitest';
import { POLICIES, policyBySlug } from '../../../content/policies';
import { getService } from '../../../content/services';

describe('P1-T13: Trust, Policy & Information Pages', () => {
  it('contains all required statutory and trust policies', () => {
    const slugs = POLICIES.map((p) => p.slug);
    expect(slugs).toContain('privacy');
    expect(slugs).toContain('terms');
    expect(slugs).toContain('editorial');
    expect(slugs).toContain('ethics');
    expect(slugs).toContain('ai-use');
    expect(slugs).toContain('copyright');
    expect(slugs).toContain('pricing-transparency');
    expect(slugs).toContain('qrate-rubric');
    expect(slugs).toContain('refunds');
  });

  it('ensures each policy has well-formed headings and body content', () => {
    for (const p of POLICIES) {
      expect(p.title.length).toBeGreaterThan(3);
      expect(p.summary.length).toBeGreaterThan(15);
      expect(p.sections.length).toBeGreaterThanOrEqual(3);
      for (const s of p.sections) {
        expect(s.heading.length).toBeGreaterThan(2);
        expect(s.body.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('guarantees academic integrity: never claims impact factor or offers degrees', () => {
    for (const p of POLICIES) {
      const allText = [
        p.title,
        p.summary,
        ...p.sections.flatMap((s) => [s.heading, ...s.body]),
      ].join(' ').toLowerCase();

      // Deceptive predatory publishing phrases forbidden
      expect(allText).not.toContain('impact factor guaranteed');
      expect(allText).not.toContain('buy a degree');
      expect(allText).not.toContain('degree awarded');
    }
  });

  it('verifies that policyBySlug resolves valid policies and returns undefined for unknown', () => {
    expect(policyBySlug('ethics')).toBeDefined();
    expect(policyBySlug('copyright')?.title).toContain('Copyright');
    expect(policyBySlug('non-existent-policy')).toBeUndefined();
  });

  it('verifies all services directory entries (P1-T13-S4)', () => {
    const requiredServices = ['raw-to-fine', 'team-book', 'consultation', 'legal-ipr', 'tax-gst', 'accreditation', 'kids-coding', 'education'];
    for (const req of requiredServices) {
      const srv = getService(req);
      expect(srv).toBeDefined();
      expect(srv?.includes.length).toBeGreaterThanOrEqual(2);
      expect(srv?.cta.href).toBeDefined();
    }
  });
});
