import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  DEMO_PERSONAS,
  generateStrongDemoPassword,
  getDemoDataPack,
  getDevSampleDataset,
  isSampleSeedEnabled,
  seedSampleDataToDb
} from './index';

describe('Dev/Staging Sample Seed & 9-Role Persona Pack (Queue v5 Item 2B)', () => {
  it('never enables sample data in production even if WAIMS_SEED_SAMPLE_DATA=1', () => {
    expect(isSampleSeedEnabled({ NODE_ENV: 'production', WAIMS_SEED_SAMPLE_DATA: '1' })).toBe(false);
    expect(isSampleSeedEnabled({ NODE_ENV: 'development', WAIMS_ENVIRONMENT: 'production', WAIMS_SEED_SAMPLE_DATA: '1' })).toBe(false);
    expect(isSampleSeedEnabled({ NODE_ENV: 'test' })).toBe(false);
    expect(isSampleSeedEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(isSampleSeedEnabled({ NODE_ENV: 'development', WAIMS_SEED_SAMPLE_DATA: '0' })).toBe(false);
    expect(isSampleSeedEnabled({ NODE_ENV: 'staging', WAIMS_SEED_SAMPLE_DATA: '1' })).toBe(true);

    expect(getDevSampleDataset({ NODE_ENV: 'production', WAIMS_SEED_SAMPLE_DATA: '1' })).toBeNull();
  });

  it('provides 12 sample catalog books (6 published + 6 open) + 1 in-review book, 6 authors, 2 institutions, all marked isSample=true', () => {
    const ds = getDevSampleDataset({ NODE_ENV: 'development' })!;
    expect(ds).not.toBeNull();
    expect(ds.sampleDataActive).toBe(true);
    expect(ds.publications).toHaveLength(12);
    expect(ds.publications.filter((b) => b.status === 'published')).toHaveLength(6);
    expect(ds.publications.filter((b) => b.status === 'accepting_chapters')).toHaveLength(6);
    expect(ds.publications.every((b) => b.isSample === true)).toBe(true);
    expect(ds.authors.every((a) => a.isSample === true)).toBe(true);
    expect(ds.institutions.every((i) => i.isSample === true)).toBe(true);
    expect(ds.qrateCards).toHaveLength(6);
    expect(ds.qrateCards.every((q) => q.isSample === true && q.status === 'confirmed')).toBe(true);
  });

  it('includes all 9 RBAC role personas on @example.test linked to review book, submissions, events, and nominations', () => {
    const pack = getDemoDataPack();
    const roles = pack.personas.map((p) => p.role).sort();
    expect(roles).toEqual([
      'admin',
      'author',
      'broadcast_media',
      'institution_admin',
      'institution_member',
      'proofreader',
      'qrate_assessor',
      'reader',
      'super_admin'
    ]);

    for (const p of DEMO_PERSONAS) {
      expect(p.email.endsWith('@example.test')).toBe(true);
      expect(p.isSample).toBe(true);
    }

    expect(pack.reviewBook.status).toBe('review');
    expect(pack.reviewBook.isSample).toBe(true);
    expect(pack.submissions.some((s) => s.status === 'under_review')).toBe(true);
    expect(pack.submissions.every((s) => s.isSample === true)).toBe(true);
    expect(pack.events).toHaveLength(1);
    expect(pack.events[0]!.isSample).toBe(true);
    expect(pack.nominations.length).toBeGreaterThanOrEqual(2);
    expect(pack.nominations.every((n) => n.isSample === true)).toBe(true);
  });

  it('generates unique cryptographic passwords into a local file only and refuses in production', async () => {
    const p1 = generateStrongDemoPassword();
    const p2 = generateStrongDemoPassword();
    expect(p1).not.toBe(p2);
    expect(p1.length).toBeGreaterThanOrEqual(20);

    await expect(
      seedSampleDataToDb(undefined, { NODE_ENV: 'production', WAIMS_SEED_SAMPLE_DATA: '1' })
    ).rejects.toMatchObject({ statusCode: 403, code: 'SAMPLE_SEED_DISABLED' });

    const tmpCreds = join(tmpdir(), `waims-demo-test-${Date.now()}.json`);
    try {
      const summary = await seedSampleDataToDb(undefined, { NODE_ENV: 'development' }, tmpCreds);
      expect(summary.seeded).toBe(true);
      expect(summary.personasCount).toBe(9);
      expect(summary.booksCount).toBe(13);
      expect(summary.eventsCount).toBe(1);
      expect(summary.nominationsCount).toBe(2);
      expect(existsSync(tmpCreds)).toBe(true);

      const written = JSON.parse(readFileSync(tmpCreds, 'utf8'));
      expect(written.accounts).toHaveLength(9);
      expect(written.accounts.every((a: { password: string }) => a.password.length >= 20)).toBe(true);
    } finally {
      if (existsSync(tmpCreds)) rmSync(tmpCreds);
    }
  });
});
