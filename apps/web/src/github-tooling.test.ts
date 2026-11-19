import { describe, it, expect } from 'vitest';
import { loadAllRoadmapTickets, buildIssuePayload, runRoadmapSync } from '../../../scripts/github-roadmap-sync.mjs';
import { PROJECT_CONFIG, generateSetupInstructions } from '../../../scripts/github-project-setup.mjs';

describe('Task S16 GitHub Tooling Suite', () => {
  it('P0-T13: loads all roadmap tickets across phases and formats issue payload', () => {
    const tickets = loadAllRoadmapTickets();
    expect(tickets.length).toBeGreaterThanOrEqual(100);

    const sample = tickets[0];
    const payload = buildIssuePayload(sample);
    expect(payload.title.startsWith(`[${sample.id}]`)).toBe(true);
    expect(payload.body).toContain('## Goal');
    expect(payload.body).toContain('## Acceptance Criteria');
    expect(payload.labels.some((l) => l.startsWith('phase:'))).toBe(true);
    expect(payload.labels.some((l) => l.startsWith('priority:'))).toBe(true);
  });

  it('P0-T13: roadmap sync executes in DRY_RUN mode without live network calls', async () => {
    const { summary, payloads } = await runRoadmapSync({ apply: false });
    expect(summary.mode).toBe('DRY_RUN');
    expect(summary.totalTickets).toBeGreaterThanOrEqual(100);
    expect(payloads.length).toBe(summary.totalTickets);
    expect(Object.keys(summary.byPhase).length).toBeGreaterThanOrEqual(8);
  });

  it('P0-T01-S5: GitHub project config defines required fields and views', () => {
    expect(PROJECT_CONFIG.fields.length).toBeGreaterThanOrEqual(5);
    expect(PROJECT_CONFIG.views.length).toBeGreaterThanOrEqual(3);

    const statusField = PROJECT_CONFIG.fields.find((f) => f.name === 'Status');
    expect(statusField?.options).toContain('Backlog');
    expect(statusField?.options).toContain('Done');

    const instructions = generateSetupInstructions();
    expect(instructions).toContain('WAIMS 2.0 Engineering Roadmap');
    expect(instructions).toContain('gh project create');
  });
});

