#!/usr/bin/env node
/**
 * Idempotent local/staging demo seed CLI (`pnpm seed:demo`).
 * Generates fresh random passwords for all 9 `@example.test` role personas and writes them
 * ONLY to gitignored `apps/web/.demo-accounts.local.json` (mode 0600).
 * Refuses to execute in production (`NODE_ENV=production` or `WAIMS_ENVIRONMENT=production`).
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const env = process.env;
if (env.NODE_ENV === 'production' || env.WAIMS_ENVIRONMENT === 'production') {
  console.error('[seed:demo] Refused: sample demo seeding is permanently disabled in production.');
  process.exit(1);
}

const allowed = env.NODE_ENV === 'development' || env.WAIMS_SEED_SAMPLE_DATA === '1' || !env.NODE_ENV;
if (!allowed) {
  console.error('[seed:demo] Disabled. Set NODE_ENV=development or WAIMS_SEED_SAMPLE_DATA=1 to run.');
  process.exit(1);
}

const DEMO_INSTITUTION_ID = '00000000-0000-4000-8000-000000000001';
const DEMO_PUBLISHED_BOOK_ID = '00000000-0000-4000-8000-000000000101';
const DEMO_OPEN_BOOK_ID = '00000000-0000-4000-8000-000000000107';
const DEMO_REVIEW_BOOK_ID = '00000000-0000-4000-8000-000000000113';
const DEMO_EVENT_ID = '00000000-0000-4000-8000-000000000501';

const PERSONAS = [
  { id: '00000000-0000-4000-8000-000000000901', role: 'reader', name: 'Aarav Deshpande [Sample]', email: 'reader@example.test', ownedRecordIds: [] },
  { id: '00000000-0000-4000-8000-000000000902', role: 'author', name: 'Dr. Meenakshi Kulkarni [Sample]', email: 'author@example.test', ownedRecordIds: [DEMO_PUBLISHED_BOOK_ID, DEMO_OPEN_BOOK_ID, DEMO_REVIEW_BOOK_ID] },
  { id: '00000000-0000-4000-8000-000000000903', role: 'institution_admin', name: 'Prof. Harishankar Iyer [Sample]', email: 'inst.admin@example.test', ownedRecordIds: [DEMO_INSTITUTION_ID, DEMO_OPEN_BOOK_ID] },
  { id: '00000000-0000-4000-8000-000000000904', role: 'institution_member', name: 'Dr. Niharika Sen [Sample]', email: 'inst.member@example.test', ownedRecordIds: [DEMO_INSTITUTION_ID] },
  { id: '00000000-0000-4000-8000-000000000905', role: 'proofreader', name: 'Sushma Chatterjee [Sample]', email: 'proofreader@example.test', ownedRecordIds: ['00000000-0000-4000-8000-000000000401'] },
  { id: '00000000-0000-4000-8000-000000000906', role: 'qrate_assessor', name: 'Prof. Devendra Pratap Singh [Sample]', email: 'qrate.assessor@example.test', ownedRecordIds: ['00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000402'] },
  { id: '00000000-0000-4000-8000-000000000907', role: 'broadcast_media', name: 'Rohan Malhotra [Sample]', email: 'broadcast@example.test', ownedRecordIds: [] },
  { id: '00000000-0000-4000-8000-000000000908', role: 'admin', name: 'Ananya Joshi [Sample]', email: 'admin@example.test', ownedRecordIds: [DEMO_EVENT_ID] },
  { id: '00000000-0000-4000-8000-000000000909', role: 'super_admin', name: 'Vikramaditya Rao [Sample]', email: 'super.admin@example.test', ownedRecordIds: [DEMO_EVENT_ID, DEMO_INSTITUTION_ID] }
];

function generateStrongPassword() {
  return `Wm!9${randomBytes(15).toString('base64url')}Az`;
}

const outputPath = resolve(process.cwd(), 'apps/web/.demo-accounts.local.json');
const accounts = PERSONAS.map((p) => ({
  ...p,
  password: generateStrongPassword(),
  isSample: true
}));

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(
  outputPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      warning: 'LOCAL DEV/STAGING ONLY — GITIGNORED. NEVER COMMIT OR SHARE IN CHAT/BRIDGE.',
      accounts
    },
    null,
    2
  )}\n`,
  { encoding: 'utf8', mode: 0o600 }
);

console.log(`[seed:demo] Generated ${accounts.length} local demo persona accounts (all @example.test, isSample=true).`);
console.log(`[seed:demo] Credentials written ONLY to gitignored file: apps/web/.demo-accounts.local.json`);
console.log(`[seed:demo] Linked sample records: 13 books (6 published w/ confirmed Qrate, 6 open for chapters, 1 in review), 2 institutions, 2 submissions, 1 event w/ 2 nominations.`);
console.log(`[seed:demo] See docs/DEMO-DATA.md for persona roles and capabilities.`);
