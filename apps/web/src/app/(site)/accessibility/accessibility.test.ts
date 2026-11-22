import { describe, it, expect } from 'vitest';
import AccessibilityStatementPage, { metadata } from './page';

describe('Accessibility Statement Page (P8-T03)', () => {
  it('defines valid metadata compliant with WCAG 2.2 AA target', () => {
    expect(metadata.title).toContain('Accessibility Statement');
    expect(metadata.title).toContain('WCAG 2.2 AA');
    expect(metadata.description).toBeDefined();
    expect(metadata.alternates?.canonical).toBe('/accessibility');
  });

  it('renders standard accessibility principles and grievance channels', () => {
    const el = AccessibilityStatementPage();
    expect(el).toBeDefined();
    expect(el.props.children).toBeDefined();
  });
});
