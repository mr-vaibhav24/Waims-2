import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { UserContext } from '@waims/types';
import { InMemoryAuditStore } from '../audit';
import {
  API_KEY_FORMAT_REGEX,
  ApiKeyManager,
  generateRawApiKey,
  hashApiKey,
  maskApiKey,
  resolveApiKeyPepper,
  verifyApiKeyHash
} from './key-manager';
import {
  defaultPublicCatalogRepository,
  PublicCatalogRepository,
  type PublicCatalogDataset
} from './catalog-repository';
import { buildOpenApiSpec, serializeOpenApiToYaml } from './openapi';

const TEST_DATASET: PublicCatalogDataset = {
  authors: [
    {
      id: 'a0000000-0000-0000-0000-000000000001',
      name: 'Test Author One',
      email: 'private-one@example.test',
      role: 'author',
      title: 'Associate Professor',
      phdStream: 'Computer Science',
      designation: 'Faculty',
      institution: 'Test Institute Alpha',
      academicSummary: 'Published researcher in test fixture.',
      photoUrl: null,
      orcidId: '0000-0002-1825-0097',
      googleScholarId: null,
      websiteUrl: null,
      joinedAt: '2025-06-12T08:00:00.000Z'
    },
    {
      id: 'a0000000-0000-0000-0000-000000000002',
      name: 'Test Author Two',
      email: 'private-two@example.test',
      role: 'author',
      title: 'Professor',
      phdStream: 'Clean Energy',
      designation: 'Chair',
      institution: 'Test Institute Beta',
      academicSummary: 'Published researcher in renewable energy.',
      photoUrl: null,
      orcidId: null,
      googleScholarId: null,
      websiteUrl: null,
      joinedAt: '2025-07-04T09:30:00.000Z'
    }
  ],
  institutions: [
    {
      id: 'd0000000-0000-0000-0000-000000000001',
      name: 'Test Institute Alpha',
      slug: 'test-institute-alpha',
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      websiteUrl: 'https://alpha.example.test',
      verified: true,
      billingEmail: 'billing-secret@alpha.example.test',
      pooledQuotaRemaining: 40,
      joinedAt: '2025-05-01T08:00:00.000Z'
    },
    {
      id: 'd0000000-0000-0000-0000-000000000099',
      name: 'Unverified Pending Institute',
      slug: 'unverified-pending-institute',
      city: 'Jaipur',
      state: 'Rajasthan',
      country: 'India',
      websiteUrl: null,
      verified: false,
      billingEmail: 'secret@pending.example.test',
      pooledQuotaRemaining: 0,
      joinedAt: '2026-11-10T10:00:00.000Z'
    }
  ],
  publications: [
    {
      id: 'b0000000-0000-0000-0000-000000000001',
      type: 'book',
      title: 'Sustainable Systems Engineering',
      subtitle: 'Fixture monograph',
      hindiTitle: 'सतत प्रणाली अभियांत्रिकी',
      description: 'Published fixture work with confirmed Qrate score.',
      hindiDescription: 'प्रकाशित परीक्षण ग्रंथ।',
      slug: 'sustainable-systems-engineering',
      bookType: 'common',
      theme: 'Sustainable Technology',
      keywords: ['sustainable', 'engineering'],
      language: 'bilingual',
      isbn: '978-93-95012-01-4',
      doi: '10.58420/test.2026.0001',
      pageCount: 220,
      coverUrl: null,
      status: 'published',
      authorId: 'a0000000-0000-0000-0000-000000000001',
      publishedAt: '2026-08-15T10:00:00.000Z'
    },
    {
      id: 'b0000000-0000-0000-0000-000000000002',
      type: 'article',
      title: 'Solar Microgrids Unconfirmed Qrate Fixture',
      subtitle: null,
      hindiTitle: 'सौर माइक्रोग्रिड अध्ययन',
      description: 'Published article whose Qrate score is still an unconfirmed AI draft.',
      hindiDescription: null,
      slug: 'solar-microgrids-unconfirmed-qrate',
      bookType: null,
      theme: 'Clean Energy',
      keywords: ['solar', 'microgrids'],
      language: 'hi',
      isbn: null,
      doi: null,
      pageCount: 24,
      coverUrl: null,
      status: 'published',
      authorId: 'a0000000-0000-0000-0000-000000000002',
      publishedAt: '2026-09-20T09:00:00.000Z'
    },
    {
      id: 'b0000000-0000-0000-0000-000000000099',
      type: 'book',
      title: 'CONFIDENTIAL UNPUBLISHED DRAFT MANUSCRIPT',
      subtitle: null,
      hindiTitle: null,
      description: 'Must never appear in Public API.',
      hindiDescription: null,
      slug: 'confidential-unpublished-draft',
      bookType: 'individual',
      theme: 'Confidential',
      keywords: ['secret', 'draft'],
      language: 'en',
      isbn: null,
      doi: null,
      pageCount: 100,
      coverUrl: null,
      status: 'draft',
      authorId: 'a0000000-0000-0000-0000-000000000001',
      publishedAt: '2026-11-15T00:00:00.000Z'
    }
  ],
  qrateCards: [
    {
      id: 'c0000000-0000-0000-0000-000000000001',
      publicationId: 'b0000000-0000-0000-0000-000000000001',
      status: 'confirmed',
      assessorId: 'a0000000-0000-0000-0000-000000000099',
      confirmedAt: '2026-08-14T16:20:00.000Z',
      overallGrade: 'A++',
      overallScore: 9.1,
      dimensions: [
        { dimension: 'research_depth', label: 'Research Depth', score: 9.2, weight: 1.2 },
        { dimension: 'innovation', label: 'Innovation', score: 9.0, weight: 1.2 },
        { dimension: 'social_benefit', label: 'Social Benefit', score: 8.8, weight: 1.0 },
        { dimension: 'sdg_alignment', label: 'SDG Alignment', score: 9.3, weight: 1.0 },
        { dimension: 'green_env', label: 'Green & Environment', score: 9.4, weight: 1.1 },
        { dimension: 'energy', label: 'Energy Efficiency', score: 9.1, weight: 1.1 },
        { dimension: 'academic_rigor', label: 'Academic Rigor', score: 9.0, weight: 1.2 },
        { dimension: 'contributor_credibility', label: 'Contributor Credibility', score: 8.9, weight: 1.0 }
      ],
      badgeUrl: 'https://waims.org/qrate/badges/b0000000-0000-0000-0000-000000000001.svg',
      verificationUrl: 'https://waims.org/qrate/verify/c0000000-0000-0000-0000-000000000001',
      verifiedAt: '2026-08-14T16:20:00.000Z'
    },
    {
      // UNCONFIRMED AI DRAFT ON A PUBLISHED WORK — MUST NEVER BE EXPOSED PUBLICLY
      id: 'c0000000-0000-0000-0000-000000000002',
      publicationId: 'b0000000-0000-0000-0000-000000000002',
      status: 'draft',
      assessorId: null,
      confirmedAt: null,
      overallGrade: 'A+++',
      overallScore: 9.8,
      dimensions: [{ dimension: 'research_depth', label: 'Research Depth', score: 9.8, weight: 1.2 }],
      badgeUrl: 'https://waims.org/qrate/badges/unconfirmed.svg',
      verificationUrl: 'https://waims.org/qrate/verify/unconfirmed',
      verifiedAt: '2026-09-19T14:45:00.000Z'
    },
    {
      // PUBLISHED STATUS WITHOUT ASSESSOR/CONFIRMED_AT — MUST ALSO BE REJECTED
      id: 'c0000000-0000-0000-0000-000000000099',
      publicationId: 'b0000000-0000-0000-0000-000000000099',
      status: 'published',
      assessorId: null,
      confirmedAt: null,
      overallGrade: 'B+',
      overallScore: 7.4,
      dimensions: [{ dimension: 'research_depth', label: 'Research Depth', score: 7.4, weight: 1.2 }],
      badgeUrl: 'https://waims.org/qrate/badges/draft.svg',
      verificationUrl: 'https://waims.org/qrate/verify/draft',
      verifiedAt: '2026-11-15T10:00:00.000Z'
    }
  ]
};

describe('P7-T04 Public REST API (OpenAPI) + API Keys', () => {
  const reader: UserContext = { id: 'user-reader-1', role: 'reader' };
  const authorA: UserContext = { id: 'user-author-a', role: 'author' };
  const authorB: UserContext = { id: 'user-author-b', role: 'author' };
  const instAdmin: UserContext = {
    id: 'user-inst-admin',
    role: 'institution_admin',
    institutionId: 'inst-alpha'
  };
  const admin: UserContext = { id: 'user-admin-1', role: 'admin' };

  describe('S2: Cryptographic Key Generation, Hashing & Production Pepper Enforcement', () => {
    const origNodeEnv = process.env.NODE_ENV;
    const origPepper = process.env.WAIMS_API_KEY_PEPPER;

    afterEach(() => {
      (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
      if (origPepper === undefined) {
        delete process.env.WAIMS_API_KEY_PEPPER;
      } else {
        process.env.WAIMS_API_KEY_PEPPER = origPepper;
      }
    });

    it('generates 256-bit keys with valid live/test prefixes and unique entropy', () => {
      const live1 = generateRawApiKey('live');
      const live2 = generateRawApiKey('live');
      const testKey = generateRawApiKey('test');

      expect(live1.plaintextKey).toMatch(API_KEY_FORMAT_REGEX);
      expect(live1.plaintextKey.startsWith('waims_live_')).toBe(true);
      expect(testKey.plaintextKey.startsWith('waims_test_')).toBe(true);
      expect(live1.plaintextKey).not.toBe(live2.plaintextKey);
      expect(live1.lastFour).toHaveLength(4);
      expect(maskApiKey(live1.keyPrefix, live1.lastFour)).toBe(
        `${live1.keyPrefix}...${live1.lastFour}`
      );
    });

    it('hashes keys with HMAC-SHA256 and verifies in constant time while rejecting tampering', () => {
      const { plaintextKey } = generateRawApiKey('live');
      const digest = hashApiKey(plaintextKey, 'test-pepper-at-least-32-characters-long');

      expect(digest).toMatch(/^[0-9a-f]{64}$/);
      expect(digest).not.toContain(plaintextKey);
      expect(verifyApiKeyHash(plaintextKey, digest, 'test-pepper-at-least-32-characters-long')).toBe(true);

      const lastChar = plaintextKey.slice(-1);
      const flipped = plaintextKey.slice(0, -1) + (lastChar === 'a' ? 'b' : 'a');
      expect(verifyApiKeyHash(flipped, digest, 'test-pepper-at-least-32-characters-long')).toBe(false);
      expect(verifyApiKeyHash(plaintextKey, digest, 'wrong-pepper-value-32-characters-long')).toBe(false);
    });

    it('requires WAIMS_API_KEY_PEPPER (32+ chars) in production with zero static fallback', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.WAIMS_API_KEY_PEPPER;

      expect(() => resolveApiKeyPepper()).toThrow(/WAIMS_API_KEY_PEPPER.*required in production/i);

      process.env.WAIMS_API_KEY_PEPPER = 'too-short';
      expect(() => resolveApiKeyPepper()).toThrow(/at least 32 characters in production/i);

      process.env.WAIMS_API_KEY_PEPPER = 'prod_pepper_0123456789abcdef0123456789abcdef';
      expect(resolveApiKeyPepper()).toBe('prod_pepper_0123456789abcdef0123456789abcdef');
    });
  });

  describe('S2: API Key Manager, RBAC, IDOR Prevention, Lifecycle & Rate Limits', () => {
    let auditStore: InMemoryAuditStore;
    let manager: ApiKeyManager;

    beforeEach(() => {
      auditStore = new InMemoryAuditStore();
      manager = new ApiKeyManager({
        pepper: 'unit-test-pepper-0123456789abcdef',
        auditStore,
        rateLimitWindowMs: 60_000
      });
    });

    it('enforces RBAC: reader denied, author allowed, non-admin blocked from enterprise tier', () => {
      expect(() =>
        manager.createKey(reader, { name: 'Reader Key', scopes: ['catalog:read'] })
      ).toThrow(/not permitted/i);

      expect(() =>
        manager.createKey(authorA, {
          name: 'Sneaky Enterprise Key',
          scopes: ['catalog:read'],
          tier: 'enterprise'
        })
      ).toThrow(/administrators/i);

      expect(() =>
        manager.createKey(authorA, {
          name: 'Over-limit Key',
          scopes: ['catalog:read'],
          tier: 'free',
          rateLimitPerMinute: 500
        })
      ).toThrow(/exceeds free tier maximum/i);

      const instCreated = manager.createKey(instAdmin, {
        name: 'Institutional Sync',
        scopes: ['catalog:read', 'authors:read'],
        tier: 'institution'
      });
      expect(instCreated.apiKey.tier).toBe('institution');
      expect(instCreated.apiKey.rateLimitPerMinute).toBe(600);

      const entCreated = manager.createKey(admin, {
        name: 'Partner Syndication',
        scopes: ['catalog:read', 'authors:read', 'qrate:read'],
        tier: 'enterprise'
      });
      expect(entCreated.apiKey.tier).toBe('enterprise');
    });

    it('never stores plaintext keys or exposes keyHash in list/get responses', () => {
      const created = manager.createKey(authorA, {
        name: 'Catalog Integrator',
        scopes: ['catalog:read']
      });

      const stored = manager._getStoredRecordForTesting(created.apiKey.id);
      expect(stored).toBeDefined();
      expect(stored!.keyHash).not.toBe(created.plaintextKey);
      expect(JSON.stringify(stored)).not.toContain(created.plaintextKey);

      const listed = manager.listKeys(authorA);
      expect(listed).toHaveLength(1);
      expect((listed[0] as Record<string, unknown>).keyHash).toBeUndefined();
      expect((listed[0] as Record<string, unknown>).plaintextKey).toBeUndefined();
    });

    it('prevents IDOR across users while allowing admin oversight', () => {
      const keyA = manager.createKey(authorA, {
        name: 'Author A Key',
        scopes: ['catalog:read']
      });
      const keyB = manager.createKey(authorB, {
        name: 'Author B Key',
        scopes: ['authors:read']
      });

      expect(manager.listKeys(authorA).map((k) => k.id)).toEqual([keyA.apiKey.id]);
      expect(() => manager.getKeyById(authorA, keyB.apiKey.id)).toThrow(/Forbidden/i);
      expect(() => manager.getUsageStats(authorA, keyB.apiKey.id)).toThrow(/Forbidden/i);
      expect(() => manager.rotateKey(authorA, keyB.apiKey.id)).toThrow(/Forbidden/i);
      expect(() => manager.revokeKey(authorA, keyB.apiKey.id)).toThrow(/Forbidden/i);

      expect(manager.listKeys(admin)).toHaveLength(2);
      const revoked = manager.revokeKey(admin, keyB.apiKey.id, 'Compliance review');
      expect(revoked.status).toBe('revoked');
    });

    it('enforces scopes, revocation, expiration, and atomic rotation with immutable audit logs', () => {
      const created = manager.createKey(authorA, {
        name: 'Scoped Key',
        scopes: ['catalog:read'],
        expiresInDays: 7
      });

      const ok = manager.verifyKey(created.plaintextKey, { requiredScope: 'catalog:read' });
      expect(ok.valid).toBe(true);
      expect(ok.apiKey?.requestCount).toBe(1);

      const denied = manager.verifyKey(created.plaintextKey, { requiredScope: 'qrate:read' });
      expect(denied.valid).toBe(false);
      expect(denied.httpStatus).toBe(403);
      expect(denied.errorCode).toBe('INSUFFICIENT_SCOPE');

      const rotated = manager.rotateKey(authorA, created.apiKey.id);
      expect(rotated.rotatedFromKeyId).toBe(created.apiKey.id);
      expect(rotated.plaintextKey).not.toBe(created.plaintextKey);

      const oldVerify = manager.verifyKey(created.plaintextKey, { requiredScope: 'catalog:read' });
      expect(oldVerify.valid).toBe(false);
      expect(oldVerify.errorCode).toBe('API_KEY_REVOKED');

      const newVerify = manager.verifyKey(rotated.plaintextKey, { requiredScope: 'catalog:read' });
      expect(newVerify.valid).toBe(true);

      const eightDaysLater = Date.now() + 8 * 24 * 60 * 60 * 1000;
      const expired = manager.verifyKey(rotated.plaintextKey, {
        requiredScope: 'catalog:read',
        now: eightDaysLater
      });
      expect(expired.valid).toBe(false);
      expect(expired.errorCode).toBe('API_KEY_EXPIRED');

      expect(auditStore.query({ action: 'api_key_created' })).toHaveLength(1);
      expect(auditStore.query({ action: 'api_key_rotated' })).toHaveLength(1);
    });

    it('enforces independent per-key sliding-window rate limits', () => {
      const keyA = manager.createKey(authorA, {
        name: 'Tight Limit Key A',
        scopes: ['catalog:read'],
        tier: 'free',
        rateLimitPerMinute: 10
      });
      const keyB = manager.createKey(authorB, {
        name: 'Independent Key B',
        scopes: ['catalog:read'],
        tier: 'free',
        rateLimitPerMinute: 10
      });

      const baseTime = 1_700_000_000_000;
      for (let i = 0; i < 10; i++) {
        const res = manager.verifyKey(keyA.plaintextKey, {
          requiredScope: 'catalog:read',
          now: baseTime + i * 100
        });
        expect(res.valid).toBe(true);
        expect(res.rateLimit?.remaining).toBe(9 - i);
      }

      const throttled = manager.verifyKey(keyA.plaintextKey, {
        requiredScope: 'catalog:read',
        now: baseTime + 2_000
      });
      expect(throttled.valid).toBe(false);
      expect(throttled.httpStatus).toBe(429);
      expect(throttled.errorCode).toBe('RATE_LIMIT_EXCEEDED');

      const resB = manager.verifyKey(keyB.plaintextKey, {
        requiredScope: 'catalog:read',
        now: baseTime + 2_000
      });
      expect(resB.valid).toBe(true);
      expect(resB.rateLimit?.remaining).toBe(9);

      const recovered = manager.verifyKey(keyA.plaintextKey, {
        requiredScope: 'catalog:read',
        now: baseTime + 61_000
      });
      expect(recovered.valid).toBe(true);
    });
  });

  describe('S1: Public Catalog, Authors, Institutions & Confirmed-Only Qrate Repository', () => {
    it('returns empty lists by default with zero hard-coded fictional people or scores (QC #1)', () => {
      const emptyRepo = new PublicCatalogRepository();
      expect(emptyRepo.listCatalog().data).toEqual([]);
      expect(emptyRepo.listAuthors().data).toEqual([]);
      expect(emptyRepo.listInstitutions().data).toEqual([]);
      expect(emptyRepo.listQrateCards().data).toEqual([]);
      expect(emptyRepo.searchPublic({ q: 'a' }).data).toEqual([]);

      expect(defaultPublicCatalogRepository.listCatalog().data).toEqual([]);
      expect(defaultPublicCatalogRepository.listAuthors().data).toEqual([]);
      expect(defaultPublicCatalogRepository.listQrateCards().data).toEqual([]);
    });

    it('excludes unpublished drafts from catalog listings and direct lookups', () => {
      const repo = new PublicCatalogRepository(TEST_DATASET);
      const all = repo.listCatalog({ limit: 50 });
      expect(all.data).toHaveLength(2);
      expect(all.data.some((i) => i.slug === 'confidential-unpublished-draft')).toBe(false);
      expect(repo.getCatalogItem('b0000000-0000-0000-0000-000000000099')).toBeNull();
      expect(repo.getCatalogItem('confidential-unpublished-draft')).toBeNull();
    });

    it('supports bilingual English/Hindi search, filters, sorting, and slug lookup', () => {
      const repo = new PublicCatalogRepository(TEST_DATASET);
      const hindiSearch = repo.listCatalog({ q: 'सौर' });
      expect(hindiSearch.data).toHaveLength(1);
      expect(hindiSearch.data[0].slug).toBe('solar-microgrids-unconfirmed-qrate');

      const bySlug = repo.getCatalogItem('sustainable-systems-engineering');
      expect(bySlug).not.toBeNull();
      expect(bySlug!.qrateCard?.dimensions).toHaveLength(8);
    });

    it('strips private email and internal role from public author profiles', () => {
      const repo = new PublicCatalogRepository(TEST_DATASET);
      const authors = repo.listAuthors();
      expect(authors.data).toHaveLength(2);
      for (const a of authors.data) {
        expect((a as Record<string, unknown>).email).toBeUndefined();
        expect((a as Record<string, unknown>).role).toBeUndefined();
        expect((a as Record<string, unknown>).passwordHash).toBeUndefined();
      }
    });

    it('exposes ONLY assessor-confirmed Qrate scores and blocks AI-draft/unconfirmed scores (QC #2)', () => {
      const repo = new PublicCatalogRepository(TEST_DATASET);
      const cards = repo.listQrateCards();
      expect(cards.data).toHaveLength(1);
      expect(cards.data[0].publicationId).toBe('b0000000-0000-0000-0000-000000000001');

      // Published work with unconfirmed draft Qrate must return null on Qrate endpoint and embedded catalog qrate
      expect(repo.getQrateCardByPublicationId('b0000000-0000-0000-0000-000000000002')).toBeNull();
      const unconfirmedPub = repo.getCatalogItem('solar-microgrids-unconfirmed-qrate');
      expect(unconfirmedPub).not.toBeNull();
      expect(unconfirmedPub!.qrate).toBeNull();
      expect(unconfirmedPub!.qrateCard).toBeNull();
    });

    it('returns only verified public institutions and strips billing/quota private fields', () => {
      const repo = new PublicCatalogRepository(TEST_DATASET);
      const institutions = repo.listInstitutions();
      expect(institutions.data).toHaveLength(1);
      expect(institutions.data[0].slug).toBe('test-institute-alpha');
      expect((institutions.data[0] as Record<string, unknown>).billingEmail).toBeUndefined();
      expect((institutions.data[0] as Record<string, unknown>).pooledQuotaRemaining).toBeUndefined();
      expect(repo.getInstitutionByIdOrSlug('unverified-pending-institute')).toBeNull();
    });

    it('performs bilingual unified search without leaking drafts or unverified institutions', () => {
      const repo = new PublicCatalogRepository(TEST_DATASET);
      const results = repo.searchPublic({ q: 'Test Institute Alpha' });
      expect(results.facets.institutions).toBe(1);
      expect(results.facets.authors).toBe(1);

      expect(repo.searchPublic({ q: 'CONFIDENTIAL UNPUBLISHED DRAFT' }).data).toHaveLength(0);
      expect(repo.searchPublic({ q: 'Unverified Pending Institute' }).data).toHaveLength(0);
    });
  });

  describe('S1: OpenAPI 3.1.0 Specification & YAML Serialization', () => {
    it('builds a valid OpenAPI 3.1.0 spec where every $ref resolves cleanly', () => {
      const spec = buildOpenApiSpec('https://api.waims.org');
      expect(spec.openapi).toBe('3.1.0');
      expect(spec.paths['/api/v1/publications']).toBeDefined();
      expect(spec.paths['/api/v1/publications/{idOrSlug}']).toBeDefined();
      expect(spec.paths['/api/v1/catalog']).toBeDefined();
      expect(spec.paths['/api/v1/authors']).toBeDefined();
      expect(spec.paths['/api/v1/institutions']).toBeDefined();
      expect(spec.paths['/api/v1/qrate']).toBeDefined();
      expect(spec.paths['/api/v1/search']).toBeDefined();
      expect(spec.paths['/api/developer/keys']).toBeDefined();

      const refs: string[] = [];
      const walk = (node: unknown) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(walk);
          return;
        }
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          if (k === '$ref' && typeof v === 'string') {
            refs.push(v);
          } else {
            walk(v);
          }
        }
      };
      walk(spec);
      expect(refs.length).toBeGreaterThan(15);

      for (const ref of refs) {
        expect(ref.startsWith('#/components/')).toBe(true);
        const parts = ref.replace(/^#\//, '').split('/');
        let cursor: unknown = spec;
        for (const part of parts) {
          // nosemgrep: prototype-pollution-loop -- test-only loop over fixed fixture keys
          cursor = (cursor as Record<string, unknown>)[part];
        }
        expect(cursor, `Unresolved OpenAPI $ref: ${ref}`).toBeDefined();
      }
    });

    it('serializes the OpenAPI 3.1 spec to deterministic YAML', () => {
      const yaml = serializeOpenApiToYaml(buildOpenApiSpec());
      expect(yaml).toContain('openapi: "3.1.0"');
      expect(yaml).toContain('title: WAIMS 2.0 Public REST API');
      expect(yaml).toContain('/api/v1/publications:');
      expect(yaml).toContain('/api/v1/institutions:');
      expect(yaml).toContain('/api/v1/search:');
    });
  });
});
