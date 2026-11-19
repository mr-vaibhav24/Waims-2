#!/usr/bin/env node
/**
 * GitHub Project v2 Setup Tool (P0-T01-S5)
 *
 * Defines and configures custom fields, single-select options, and default views
 * for the WAIMS 2.0 GitHub Project board.
 *
 * Usage:
 *   node scripts/github-project-setup.mjs [--dry-run] [--json]
 */

export const PROJECT_CONFIG = {
  projectTitle: 'WAIMS 2.0 Engineering Roadmap',
  description: 'Production publishing engine development across Phase 0 to Phase 8.',
  fields: [
    {
      name: 'Status',
      type: 'SINGLE_SELECT',
      options: ['Backlog', 'Ready', 'In Progress', 'Review/QC', 'Done'],
    },
    {
      name: 'Phase',
      type: 'SINGLE_SELECT',
      options: [
        'Phase 0 · Scaffolding',
        'Phase 1 · Foundation & Public Site',
        'Phase 2 · Author Studio & Editorial',
        'Phase 3 · Reader, Audio & Paywall',
        'Phase 4 · Institutional Subscriptions',
        'Phase 5 · Community & Events',
        'Phase 6 · Professional Services',
        'Phase 7 · AI & RAG Services',
        'Phase 8 · Release & Security Audits',
      ],
    },
    {
      name: 'Lane',
      type: 'SINGLE_SELECT',
      options: [
        'Lane A · Backend & Stores (Prisha)',
        'Lane B · Frontend Screens (Claude)',
        'Lane C · Worker & AI Pipeline',
        'Lane R · Release & Governance',
      ],
    },
    {
      name: 'Priority',
      type: 'SINGLE_SELECT',
      options: ['P0 · Blocker / Foundation', 'P1 · Core Feature', 'P2 · Polish & Enhancement'],
    },
    {
      name: 'QC Status',
      type: 'SINGLE_SELECT',
      options: ['Unverified', 'Self-QC Passed', 'Claude QC Passed', 'Owner Signed Off'],
    },
    {
      name: 'Estimate Hours',
      type: 'NUMBER',
    },
  ],
  views: [
    {
      name: 'Phase Roadmap',
      layout: 'BOARD',
      groupBy: 'Phase',
      visibleFields: ['Title', 'Assignee', 'Priority', 'Lane', 'Status'],
    },
    {
      name: 'Active Sprint Board',
      layout: 'BOARD',
      groupBy: 'Status',
      visibleFields: ['Title', 'Assignee', 'Priority', 'Phase', 'QC Status'],
    },
    {
      name: 'Lane A vs B Delivery',
      layout: 'TABLE',
      groupBy: 'Lane',
      visibleFields: ['Title', 'Status', 'Priority', 'Assignee', 'Estimate Hours'],
    },
    {
      name: 'QC & Sign-Off Verification',
      layout: 'TABLE',
      filter: 'Status:Review/QC',
      visibleFields: ['Title', 'Assignee', 'QC Status', 'Phase'],
    },
  ],
};

export function generateSetupInstructions() {
  return `
# GitHub Project v2 Setup Guide for Owner

1. Run the GitHub CLI to link or create the Project:
   \`\`\`bash
   gh project create --owner mr-vaibhav24 --title "${PROJECT_CONFIG.projectTitle}"
   \`\`\`

2. Add Custom Fields:
${PROJECT_CONFIG.fields.map((f) => `   - **${f.name}** (${f.type})${f.options ? `: ${f.options.join(', ')}` : ''}`).join('\n')}

3. Configured Project Views:
${PROJECT_CONFIG.views.map((v) => `   - **${v.name}** (${v.layout} view grouped by ${v.groupBy || 'filter ' + v.filter})`).join('\n')}
`;
}

if (process.argv[1] && process.argv[1].endsWith('github-project-setup.mjs')) {
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(PROJECT_CONFIG, null, 2));
    process.exit(0);
  }
  console.log(`\n============================================================`);
  console.log(`  GITHUB PROJECT v2 SCHEMA GENERATOR (P0-T01-S5)`);
  console.log(`============================================================`);
  console.log(`Title: ${PROJECT_CONFIG.projectTitle}`);
  console.log(`Custom Fields Defined: ${PROJECT_CONFIG.fields.length}`);
  console.log(`Configured Views:      ${PROJECT_CONFIG.views.length}`);
  console.log(`------------------------------------------------------------`);
  console.log(generateSetupInstructions());
  console.log(`============================================================\n`);
}

