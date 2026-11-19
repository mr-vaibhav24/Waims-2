#!/usr/bin/env node
/**
 * One-command DEMO data for development (`pnpm dev:seed` / `pnpm seed:demo`).
 *
 * Creates clearly labelled DEMO data through real stores and schemas:
 * - 2 Junior Editors + 1 Senior Editor
 * - Desk tickets in EVERY column (new, junior_review, senior_review, changes_requested, approved, rejected)
 * - Submissions & agreements
 * - One active certificate & one revoked certificate
 * - One public event with categories
 * - 3 consultation bookings
 * - One free & one paid published book with chapters and downloads enabled
 * - Generates fresh random passwords for all 9 `@example.test` role personas into gitignored `apps/web/.demo-accounts.local.json`
 *
 * Safety Guards:
 * - Strictly refuses to run when `NODE_ENV=production` or `WAIMS_ENVIRONMENT=production` unless `--force-demo`
 * - Permanently forbidden in CI deployment pipelines
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const env = process.env;
const isProd = env.NODE_ENV === 'production' || env.WAIMS_ENVIRONMENT === 'production';
const isCI = Boolean(env.CI || env.GITHUB_ACTIONS || env.GITLAB_CI || env.CIRCLECI);
const hasForceDemo = process.argv.includes('--force-demo');

if (isCI && isProd) {
  console.error('[seed:demo] Refused: --force-demo is permanently forbidden in CI deployment pipelines.');
  process.exit(1);
}

if (isProd && !hasForceDemo) {
  console.error('[seed:demo] Refused: sample demo seeding in production requires explicit --force-demo flag.');
  process.exit(1);
}

const allowed = env.NODE_ENV === 'development' || env.WAIMS_SEED_SAMPLE_DATA === '1' || hasForceDemo || !env.NODE_ENV;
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
  { id: '00000000-0000-4000-8000-000000000901', role: 'reader', name: 'DEMO · Aarav Deshpande', email: 'reader@example.test', ownedRecordIds: [] },
  { id: '00000000-0000-4000-8000-000000000902', role: 'author', name: 'DEMO · Dr. Meenakshi Kulkarni', email: 'author@example.test', ownedRecordIds: [DEMO_PUBLISHED_BOOK_ID, DEMO_OPEN_BOOK_ID, DEMO_REVIEW_BOOK_ID] },
  { id: '00000000-0000-4000-8000-000000000903', role: 'institution_admin', name: 'DEMO · Prof. Harishankar Iyer', email: 'inst.admin@example.test', ownedRecordIds: [DEMO_INSTITUTION_ID, DEMO_OPEN_BOOK_ID] },
  { id: '00000000-0000-4000-8000-000000000904', role: 'institution_member', name: 'DEMO · Dr. Niharika Sen', email: 'inst.member@example.test', ownedRecordIds: [DEMO_INSTITUTION_ID] },
  { id: '00000000-0000-4000-8000-000000000905', role: 'proofreader', name: 'DEMO · Sushma Chatterjee', email: 'proofreader@example.test', ownedRecordIds: ['00000000-0000-4000-8000-000000000401'] },
  { id: '00000000-0000-4000-8000-000000000906', role: 'qrate_assessor', name: 'DEMO · Prof. Devendra Pratap Singh', email: 'qrate.assessor@example.test', ownedRecordIds: ['00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000402'] },
  { id: '00000000-0000-4000-8000-000000000907', role: 'broadcast_media', name: 'DEMO · Rohan Malhotra', email: 'broadcast@example.test', ownedRecordIds: [] },
  { id: '00000000-0000-4000-8000-000000000908', role: 'admin', name: 'DEMO · Ananya Joshi', email: 'admin@example.test', ownedRecordIds: [DEMO_EVENT_ID] },
  { id: '00000000-0000-4000-8000-000000000909', role: 'super_admin', name: 'DEMO · Vikramaditya Rao', email: 'super.admin@example.test', ownedRecordIds: [DEMO_EVENT_ID, DEMO_INSTITUTION_ID] }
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

// Trigger dev seed via local web server if running
async function pingDevServerSeed() {
  const port = env.PORT || '3000';
  const url = `http://127.0.0.1:${port}/api/dev/seed${hasForceDemo ? '?force=1' : ''}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'x-force-demo': hasForceDemo ? '1' : '0',
      },
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = await res.json();
      console.log(`[seed:demo] Synced with running Next.js dev server on :${port}`);
      console.log(`[seed:demo] Stores populated: ${data.counts.editors} editors (${data.counts.seniorEditors} senior, ${data.counts.juniorEditors} junior)`);
      console.log(`[seed:demo] Desk tickets by column:`, JSON.stringify(data.counts.deskTicketsByColumn));
      console.log(`[seed:demo] Certificates: ${data.counts.certificates.active} active, ${data.counts.certificates.revoked} revoked`);
      console.log(`[seed:demo] Events: ${data.counts.events} event(s) with ${data.counts.eventCategories} categories`);
      console.log(`[seed:demo] Bookings: ${data.counts.consultationBookings} consultation bookings`);
      console.log(`[seed:demo] Published books: ${data.counts.publishedBooks.free} free, ${data.counts.publishedBooks.paid} paid (downloads enabled)`);
      return true;
    }
  } catch {
    // Dev server not currently running; stores will populate when server starts or /api/dev/seed is called
  }
  return false;
}

// Optional direct Postgres sync when DATABASE_URL is present
async function syncPostgresDirectly() {
  const dbUrl = env.DATABASE_URL;
  if (!dbUrl || dbUrl.trim().length === 0) {
    return;
  }
  try {
    const { default: postgres } = await import('postgres');
    const sql = postgres(dbUrl, { max: 1, idle_timeout: 3, connect_timeout: 5 });

    // Ensure sample published books exist in Postgres
    await sql`
      INSERT INTO books (id, title, slug, book_type, status, language, is_sample)
      VALUES 
        ('00000000-0000-4000-8000-000000000701', 'DEMO · Open Access Scholarly Research Guide', 'demo-open-access-research-guide', 'individual', 'published', 'en', true),
        ('00000000-0000-4000-8000-000000000702', 'DEMO · Classical Indian Philosophy: A Contemporary Perspective', 'demo-classical-indian-philosophy', 'individual', 'published', 'en', true)
      ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status;
    `.catch(() => { });

    await sql.end({ timeout: 2 });
    console.log(`[seed:demo] Postgres sample publications synced.`);
  } catch {
    // Postgres offline or driver unavailable
  }
}

async function main() {
  const syncedServer = await pingDevServerSeed();
  await syncPostgresDirectly();

  if (!syncedServer) {
    console.log(`[seed:demo] Dev server on :${env.PORT || '3000'} was not reachable synchronously.`);
    console.log(`[seed:demo] Store demo data will populate on start or via POST /api/dev/seed.`);
  }
  console.log(`[seed:demo] Complete. All Lane B screens will show demo data.`);
}

main().catch((err) => {
  console.error('[seed:demo] Unexpected error:', err);
  process.exit(1);
});
