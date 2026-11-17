import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import {
  PaginationMetaSchema,
  PublicAuthorProfileSchema,
  PublicCatalogItemSchema,
  PublicInstitutionProfileSchema,
  PublicQrateCardSchema,
  PublicSearchHitSchema
} from '@waims/types';
import {
  defaultAuthEngine,
  defaultPublicCatalogRepository,
  type PublicCatalogDataset
} from '@waims/db';
import { extractClientIp } from '../../../lib/public-api-auth';
import { GET as getHealth } from './health/route';
import { GET as getOpenApiJson } from './openapi.json/route';
import { GET as getOpenApiYaml } from './openapi.yaml/route';
import { GET as getCatalog } from './catalog/route';
import { GET as getCatalogItem } from './catalog/[id]/route';
import { GET as getPublications } from './publications/route';
import { GET as getPublication } from './publications/[id]/route';
import { GET as getAuthors } from './authors/route';
import { GET as getAuthorById } from './authors/[id]/route';
import { GET as getInstitutions } from './institutions/route';
import { GET as getInstitutionById } from './institutions/[id]/route';
import { GET as getQrate } from './qrate/route';
import { GET as getQrateByPub } from './qrate/[publicationId]/route';
import { GET as getSearch } from './search/route';
import { GET as listDevKeys, POST as createDevKey } from '../developer/keys/route';
import { GET as getDevKey, DELETE as deleteDevKey } from '../developer/keys/[id]/route';
import { POST as rotateDevKey } from '../developer/keys/[id]/rotate/route';

const TEST_FIXTURES: PublicCatalogDataset = {
  authors: [
    {
      id: 'a0000000-0000-0000-0000-000000000001',
      name: 'Fixture Author One',
      email: 'private-author@example.test',
      role: 'author',
      title: 'Associate Professor',
      phdStream: 'Computer Science',
      designation: 'Faculty',
      institution: 'Fixture Institute One',
      academicSummary: 'Fixture researcher profile.',
      photoUrl: null,
      orcidId: '0000-0002-1825-0097',
      googleScholarId: null,
      websiteUrl: null,
      joinedAt: '2025-06-12T08:00:00.000Z'
    }
  ],
  institutions: [
    {
      id: 'd0000000-0000-0000-0000-000000000001',
      name: 'Fixture Institute One',
      slug: 'fixture-institute-one',
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      websiteUrl: 'https://fixture-one.example.test',
      verified: true,
      billingEmail: 'private-billing@fixture-one.example.test',
      pooledQuotaRemaining: 25,
      joinedAt: '2025-05-01T08:00:00.000Z'
    },
    {
      id: 'd0000000-0000-0000-0000-000000000099',
      name: 'Unverified Fixture College',
      slug: 'unverified-fixture-college',
      city: 'Jaipur',
      state: 'Rajasthan',
      country: 'India',
      websiteUrl: null,
      verified: false,
      billingEmail: 'secret@unverified.example.test',
      pooledQuotaRemaining: 0,
      joinedAt: '2026-11-10T10:00:00.000Z'
    }
  ],
  publications: [
    {
      id: 'b0000000-0000-0000-0000-000000000001',
      type: 'book',
      title: 'Fixture Sustainable Computing',
      subtitle: 'Confirmed Qrate Fixture',
      hindiTitle: 'सतत कंप्यूटिंग परीक्षण',
      description: 'Published fixture work.',
      hindiDescription: null,
      slug: 'fixture-sustainable-computing',
      bookType: 'common',
      theme: 'Sustainable Technology',
      keywords: ['sustainable', 'computing'],
      language: 'bilingual',
      isbn: '978-93-95012-01-4',
      doi: '10.58420/test.2026.0001',
      pageCount: 200,
      coverUrl: null,
      status: 'published',
      authorId: 'a0000000-0000-0000-0000-000000000001',
      publishedAt: '2026-08-15T10:00:00.000Z'
    },
    {
      id: 'b0000000-0000-0000-0000-000000000002',
      type: 'article',
      title: 'Fixture Unconfirmed Qrate Article',
      subtitle: null,
      hindiTitle: null,
      description: 'Published article whose Qrate card is not confirmed by an assessor.',
      hindiDescription: null,
      slug: 'fixture-unconfirmed-qrate',
      bookType: null,
      theme: 'Clean Energy',
      keywords: ['solar'],
      language: 'en',
      isbn: null,
      doi: null,
      pageCount: 18,
      coverUrl: null,
      status: 'published',
      authorId: 'a0000000-0000-0000-0000-000000000001',
      publishedAt: '2026-09-20T09:00:00.000Z'
    },
    {
      id: 'b0000000-0000-0000-0000-000000000099',
      type: 'book',
      title: 'CONFIDENTIAL UNPUBLISHED DRAFT',
      subtitle: null,
      hindiTitle: null,
      description: 'Must never appear.',
      hindiDescription: null,
      slug: 'confidential-unpublished-draft',
      bookType: 'individual',
      theme: 'Confidential',
      keywords: ['secret'],
      language: 'en',
      isbn: null,
      doi: null,
      pageCount: 90,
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
        { dimension: 'research_depth', label: 'Research Depth', score: 9.4, weight: 1.2 },
        { dimension: 'innovation', label: 'Innovation', score: 9.2, weight: 1.2 },
        { dimension: 'social_benefit', label: 'Social Benefit', score: 8.8, weight: 1.0 },
        { dimension: 'sdg_alignment', label: 'SDG Alignment', score: 9.3, weight: 1.0 },
        { dimension: 'green_env', label: 'Green & Environment', score: 9.6, weight: 1.1 },
        { dimension: 'energy', label: 'Energy Efficiency', score: 9.5, weight: 1.1 },
        { dimension: 'academic_rigor', label: 'Academic Rigor', score: 8.7, weight: 1.2 },
        { dimension: 'contributor_credibility', label: 'Contributor Credibility', score: 8.5, weight: 1.0 }
      ],
      badgeUrl: 'https://waims.org/qrate/badges/b0000000-0000-0000-0000-000000000001.svg',
      verificationUrl: 'https://waims.org/qrate/verify/c0000000-0000-0000-0000-000000000001',
      verifiedAt: '2026-08-14T16:20:00.000Z'
    },
    {
      // Unconfirmed draft score — must NOT be exposed publicly
      id: 'c0000000-0000-0000-0000-000000000002',
      publicationId: 'b0000000-0000-0000-0000-000000000002',
      status: 'draft',
      assessorId: null,
      confirmedAt: null,
      overallGrade: 'A+++',
      overallScore: 9.9,
      dimensions: [{ dimension: 'research_depth', label: 'Research Depth', score: 9.9, weight: 1.2 }],
      badgeUrl: 'https://waims.org/qrate/badges/unconfirmed.svg',
      verificationUrl: 'https://waims.org/qrate/verify/unconfirmed',
      verifiedAt: '2026-09-19T14:45:00.000Z'
    }
  ]
};

function makeRequest(
  url: string,
  options?: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    sessionToken?: string;
  }
): NextRequest {
  const headers = new Headers(options?.headers);
  if (options?.sessionToken) {
    headers.set('cookie', `waims_session=${options.sessionToken}`);
  }
  if (options?.body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  return new NextRequest(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('P7-T04 Public REST API v1 & Developer Key Route Integration Tests', () => {
  let authorSessionToken = '';
  let readerSessionToken = '';
  let fullScopeKey = '';
  let fullScopeKeyId = '';
  let catalogOnlyKey = '';

  beforeAll(() => {
    defaultPublicCatalogRepository.replaceDataset({});

    const authorEmail = `api-author-${Date.now()}@waims.org`;
    defaultAuthEngine.register({
      name: 'API Test Author',
      email: authorEmail,
      password: 'StrongPassword#2026',
      role: 'author'
    });
    const authorLogin = defaultAuthEngine.login({
      email: authorEmail,
      password: 'StrongPassword#2026'
    });
    authorSessionToken = authorLogin.sessionToken!;

    const readerEmail = `api-reader-${Date.now()}@waims.org`;
    defaultAuthEngine.register({
      name: 'API Test Reader',
      email: readerEmail,
      password: 'StrongPassword#2026',
      role: 'reader'
    });
    const readerLogin = defaultAuthEngine.login({
      email: readerEmail,
      password: 'StrongPassword#2026'
    });
    readerSessionToken = readerLogin.sessionToken!;
  });

  afterAll(() => {
    defaultPublicCatalogRepository.replaceDataset({});
  });

  it('serves unauthenticated health check and OpenAPI 3.1 JSON + YAML specs', async () => {
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe('ok');
    expect(healthJson.openapi).toBe('3.1.0');

    const jsonRes = await getOpenApiJson(makeRequest('http://localhost:3000/api/v1/openapi.json'));
    expect(jsonRes.status).toBe(200);
    const spec = await jsonRes.json();
    expect(spec.openapi).toBe('3.1.0');
    expect(spec.paths['/api/v1/publications']).toBeDefined();

    const yamlRes = await getOpenApiYaml(makeRequest('http://localhost:3000/api/v1/openapi.yaml'));
    expect(yamlRes.status).toBe(200);
    expect(yamlRes.headers.get('content-type')).toContain('application/yaml');
    const yamlText = await yamlRes.text();
    expect(yamlText).toContain('openapi: "3.1.0"');
  });

  it('enforces session + RBAC on /api/developer/keys and provisions hashed keys', async () => {
    const unauth = await listDevKeys(makeRequest('http://localhost:3000/api/developer/keys'));
    expect(unauth.status).toBe(401);

    const readerAttempt = await createDevKey(
      makeRequest('http://localhost:3000/api/developer/keys', {
        method: 'POST',
        sessionToken: readerSessionToken,
        body: { name: 'Reader Denied', scopes: ['catalog:read'] }
      })
    );
    expect(readerAttempt.status).toBe(403);

    const createdRes = await createDevKey(
      makeRequest('http://localhost:3000/api/developer/keys', {
        method: 'POST',
        sessionToken: authorSessionToken,
        body: {
          name: 'Integration Full Scope Key',
          scopes: ['catalog:read', 'authors:read', 'institutions:read', 'qrate:read', 'search:read'],
          environment: 'live',
          tier: 'free',
          rateLimitPerMinute: 60
        }
      })
    );
    expect(createdRes.status).toBe(201);
    expect(createdRes.headers.get('cache-control')).toContain('no-store');
    const createdBody = await createdRes.json();
    expect(createdBody.plaintextKey).toMatch(/^waims_live_[0-9a-f]{64}$/);
    fullScopeKey = createdBody.plaintextKey;
    fullScopeKeyId = createdBody.apiKey.id;

    const scopedRes = await createDevKey(
      makeRequest('http://localhost:3000/api/developer/keys', {
        method: 'POST',
        sessionToken: authorSessionToken,
        body: {
          name: 'Catalog Only Key',
          scopes: ['catalog:read'],
          environment: 'test',
          tier: 'free',
          rateLimitPerMinute: 10
        }
      })
    );
    expect(scopedRes.status).toBe(201);
    const scopedBody = await scopedRes.json();
    catalogOnlyKey = scopedBody.plaintextKey;

    const listRes = await listDevKeys(
      makeRequest('http://localhost:3000/api/developer/keys', {
        sessionToken: authorSessionToken
      })
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.data.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(listBody)).not.toContain(fullScopeKey);
    expect(JSON.stringify(listBody)).not.toContain('keyHash');
  });

  it('returns empty lists by default when no real published records exist (QC #1)', async () => {
    const emptyCat = await (
      await getCatalog(
        makeRequest('http://localhost:3000/api/v1/catalog', {
          headers: { 'X-API-Key': fullScopeKey }
        })
      )
    ).json();
    expect(emptyCat.data).toEqual([]);
    expect(emptyCat.pagination.total).toBe(0);

    const emptyAuthors = await (
      await getAuthors(
        makeRequest('http://localhost:3000/api/v1/authors', {
          headers: { 'X-API-Key': fullScopeKey }
        })
      )
    ).json();
    expect(emptyAuthors.data).toEqual([]);

    const emptyQrate = await (
      await getQrate(
        makeRequest('http://localhost:3000/api/v1/qrate', {
          headers: { 'X-API-Key': fullScopeKey }
        })
      )
    ).json();
    expect(emptyQrate.data).toEqual([]);
  });

  it('rejects missing keys and query-string keys on /api/v1/catalog', async () => {
    const missing = await getCatalog(makeRequest('http://localhost:3000/api/v1/catalog'));
    expect(missing.status).toBe(401);

    const queryKey = await getCatalog(
      makeRequest(`http://localhost:3000/api/v1/catalog?api_key=${fullScopeKey}`)
    );
    expect(queryKey.status).toBe(401);
    const body = await queryKey.json();
    expect(body.error.code).toBe('API_KEY_IN_QUERY_FORBIDDEN');
  });

  it('serves /api/v1/catalog, /authors, and confirmed-only /qrate with rate-limit headers', async () => {
    defaultPublicCatalogRepository.replaceDataset(TEST_FIXTURES);

    const catRes = await getCatalog(
      makeRequest('http://localhost:3000/api/v1/catalog?q=Sustainable', {
        headers: { 'X-API-Key': fullScopeKey }
      })
    );
    expect(catRes.status).toBe(200);
    expect(catRes.headers.get('x-ratelimit-limit')).toBe('60');
    expect(catRes.headers.get('x-request-id')).toBeTruthy();
    expect(catRes.headers.get('access-control-allow-origin')).toBe('*');
    const catJson = await catRes.json();
    expect(catJson.success).toBe(true);
    expect(catJson.data).toHaveLength(1);

    // Draft lookup returns 404
    const draftRes = await getCatalogItem(
      makeRequest('http://localhost:3000/api/v1/catalog/confidential-unpublished-draft', {
        headers: { 'X-API-Key': fullScopeKey }
      }),
      { params: Promise.resolve({ id: 'confidential-unpublished-draft' }) }
    );
    expect(draftRes.status).toBe(404);

    // Authors list via Authorization: Bearer — verifies zero PII leakage
    const authorsRes = await getAuthors(
      makeRequest('http://localhost:3000/api/v1/authors', {
        headers: { Authorization: `Bearer ${fullScopeKey}` }
      })
    );
    expect(authorsRes.status).toBe(200);
    const authorsJson = await authorsRes.json();
    expect(authorsJson.data).toHaveLength(1);
    expect(authorsJson.data[0].email).toBeUndefined();

    // Single author detail
    const authorDetailRes = await getAuthorById(
      makeRequest('http://localhost:3000/api/v1/authors/a0000000-0000-0000-0000-000000000001', {
        headers: { 'X-API-Key': fullScopeKey }
      }),
      { params: Promise.resolve({ id: 'a0000000-0000-0000-0000-000000000001' }) }
    );
    expect(authorDetailRes.status).toBe(200);
    const authorDetail = await authorDetailRes.json();
    expect(authorDetail.data.works).toHaveLength(2);

    // Confirmed Qrate only (QC #2): unconfirmed draft on published article returns 404
    const qrateRes = await getQrate(
      makeRequest('http://localhost:3000/api/v1/qrate', {
        headers: { 'X-API-Key': fullScopeKey }
      })
    );
    expect(qrateRes.status).toBe(200);
    const qrateJson = await qrateRes.json();
    expect(qrateJson.data).toHaveLength(1);

    const unconfirmedQrateRes = await getQrateByPub(
      makeRequest('http://localhost:3000/api/v1/qrate/b0000000-0000-0000-0000-000000000002', {
        headers: { 'X-API-Key': fullScopeKey }
      }),
      { params: Promise.resolve({ publicationId: 'b0000000-0000-0000-0000-000000000002' }) }
    );
    expect(unconfirmedQrateRes.status).toBe(404);

    const singleQrateRes = await getQrateByPub(
      makeRequest('http://localhost:3000/api/v1/qrate/b0000000-0000-0000-0000-000000000001', {
        headers: { 'X-API-Key': fullScopeKey }
      }),
      { params: Promise.resolve({ publicationId: 'b0000000-0000-0000-0000-000000000001' }) }
    );
    expect(singleQrateRes.status).toBe(200);
    const singleQrate = await singleQrateRes.json();
    expect(singleQrate.data.dimensions).toHaveLength(8);
  });

  it('enforces scope restriction (403) and per-key rate limits (429 with Retry-After)', async () => {
    const forbidden = await getQrate(
      makeRequest('http://localhost:3000/api/v1/qrate', {
        headers: { 'X-API-Key': catalogOnlyKey }
      })
    );
    expect(forbidden.status).toBe(403);
    const forbJson = await forbidden.json();
    expect(forbJson.error.code).toBe('INSUFFICIENT_SCOPE');

    for (let i = 0; i < 10; i++) {
      const ok = await getCatalog(
        makeRequest('http://localhost:3000/api/v1/catalog', {
          headers: { 'X-API-Key': catalogOnlyKey }
        })
      );
      expect(ok.status).toBe(200);
    }

    const throttled = await getCatalog(
      makeRequest('http://localhost:3000/api/v1/catalog', {
        headers: { 'X-API-Key': catalogOnlyKey }
      })
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('supports key detail + usage stats, atomic rotation, and immediate revocation', async () => {
    const detailRes = await getDevKey(
      makeRequest(`http://localhost:3000/api/developer/keys/${fullScopeKeyId}`, {
        sessionToken: authorSessionToken
      }),
      { params: Promise.resolve({ id: fullScopeKeyId }) }
    );
    expect(detailRes.status).toBe(200);
    const detailBody = await detailRes.json();
    expect(detailBody.usage.totalRequests).toBeGreaterThanOrEqual(5);

    const rotRes = await rotateDevKey(
      makeRequest(`http://localhost:3000/api/developer/keys/${fullScopeKeyId}/rotate`, {
        method: 'POST',
        sessionToken: authorSessionToken
      }),
      { params: Promise.resolve({ id: fullScopeKeyId }) }
    );
    expect(rotRes.status).toBe(200);
    const rotBody = await rotRes.json();
    const rotatedKey = rotBody.plaintextKey;
    const rotatedKeyId = rotBody.apiKey.id;

    const oldRejected = await getCatalog(
      makeRequest('http://localhost:3000/api/v1/catalog', {
        headers: { 'X-API-Key': fullScopeKey }
      })
    );
    expect(oldRejected.status).toBe(401);

    const newAccepted = await getCatalog(
      makeRequest('http://localhost:3000/api/v1/catalog', {
        headers: { 'X-API-Key': rotatedKey }
      })
    );
    expect(newAccepted.status).toBe(200);

    const revRes = await deleteDevKey(
      makeRequest(`http://localhost:3000/api/developer/keys/${rotatedKeyId}`, {
        method: 'DELETE',
        sessionToken: authorSessionToken,
        body: { reason: 'End of integration test' }
      }),
      { params: Promise.resolve({ id: rotatedKeyId }) }
    );
    expect(revRes.status).toBe(200);

    const afterRevoke = await getCatalog(
      makeRequest('http://localhost:3000/api/v1/catalog', {
        headers: { 'X-API-Key': rotatedKey }
      })
    );
    expect(afterRevoke.status).toBe(401);
  });

  it('verifies OpenAPI 3.1 contract compliance across publications, authors, institutions, qrate, and search endpoints', async () => {
    defaultPublicCatalogRepository.replaceDataset(TEST_FIXTURES);

    const contractKeyRes = await createDevKey(
      makeRequest('http://localhost:3000/api/developer/keys', {
        method: 'POST',
        sessionToken: authorSessionToken,
        body: {
          name: 'OpenAPI Contract Verification Key',
          scopes: ['catalog:read', 'authors:read', 'institutions:read', 'qrate:read', 'search:read'],
          environment: 'test',
          tier: 'free',
          rateLimitPerMinute: 60
        }
      })
    );
    expect(contractKeyRes.status).toBe(201);
    const { plaintextKey: contractKey } = await contractKeyRes.json();

    const specRes = await getOpenApiJson(makeRequest('http://localhost:3000/api/v1/openapi.json'));
    const spec = await specRes.json();

    const assertMatchesComponent = (schemaName: string, payload: Record<string, unknown>) => {
      const schema = spec.components.schemas[schemaName] as {
        required?: string[];
        allOf?: Array<{ $ref?: string; required?: string[] }>;
      };
      expect(schema, `Missing OpenAPI schema ${schemaName}`).toBeDefined();
      const requiredKeys = new Set<string>(schema.required ?? []);
      if (schema.allOf) {
        for (const sub of schema.allOf) {
          if (sub.$ref) {
            const target = sub.$ref.split('/').pop()!;
            const resolved = spec.components.schemas[target] as { required?: string[] };
            (resolved?.required ?? []).forEach((k) => requiredKeys.add(k));
          }
          (sub.required ?? []).forEach((k) => requiredKeys.add(k));
        }
      }
      for (const reqKey of requiredKeys) {
        expect(
          payload[reqKey],
          `Response missing OpenAPI required field ${schemaName}.${reqKey}`
        ).not.toBeUndefined();
      }
    };

    // 1. /api/v1/publications & /api/v1/publications/[id]
    const pubListRes = await getPublications(
      makeRequest('http://localhost:3000/api/v1/publications', {
        headers: { 'X-API-Key': contractKey }
      })
    );
    expect(pubListRes.status).toBe(200);
    const pubList = await pubListRes.json();
    expect(PaginationMetaSchema.safeParse(pubList.pagination).success).toBe(true);
    for (const item of pubList.data) {
      expect(PublicCatalogItemSchema.safeParse(item).success).toBe(true);
      assertMatchesComponent('PublicCatalogItem', item);
    }

    const pubDetailRes = await getPublication(
      makeRequest('http://localhost:3000/api/v1/publications/fixture-sustainable-computing', {
        headers: { 'X-API-Key': contractKey }
      }),
      { params: Promise.resolve({ id: 'fixture-sustainable-computing' }) }
    );
    expect(pubDetailRes.status).toBe(200);
    const pubDetail = await pubDetailRes.json();
    assertMatchesComponent('PublicCatalogItemDetail', pubDetail.data);

    // 2. /api/v1/institutions & /api/v1/institutions/[id]
    const unauthScopeInst = await getInstitutions(
      makeRequest('http://localhost:3000/api/v1/institutions', {
        headers: { 'X-API-Key': catalogOnlyKey }
      })
    );
    expect(unauthScopeInst.status).toBe(403);

    const instListRes = await getInstitutions(
      makeRequest('http://localhost:3000/api/v1/institutions', {
        headers: { 'X-API-Key': contractKey }
      })
    );
    expect(instListRes.status).toBe(200);
    const instList = await instListRes.json();
    expect(PaginationMetaSchema.safeParse(instList.pagination).success).toBe(true);
    for (const inst of instList.data) {
      expect(PublicInstitutionProfileSchema.safeParse(inst).success).toBe(true);
      assertMatchesComponent('PublicInstitutionProfile', inst);
      expect(inst.billingEmail).toBeUndefined();
      expect(inst.pooledQuotaRemaining).toBeUndefined();
    }

    const unverifiedInstRes = await getInstitutionById(
      makeRequest('http://localhost:3000/api/v1/institutions/unverified-fixture-college', {
        headers: { 'X-API-Key': contractKey }
      }),
      { params: Promise.resolve({ id: 'unverified-fixture-college' }) }
    );
    expect(unverifiedInstRes.status).toBe(404);

    const instDetailRes = await getInstitutionById(
      makeRequest('http://localhost:3000/api/v1/institutions/fixture-institute-one', {
        headers: { 'X-API-Key': contractKey }
      }),
      { params: Promise.resolve({ id: 'fixture-institute-one' }) }
    );
    expect(instDetailRes.status).toBe(200);
    const instDetail = await instDetailRes.json();
    assertMatchesComponent('PublicInstitutionDetail', instDetail.data);

    // 3. /api/v1/authors contract
    const authRes = await getAuthors(
      makeRequest('http://localhost:3000/api/v1/authors', { headers: { 'X-API-Key': contractKey } })
    );
    const authBody = await authRes.json();
    for (const author of authBody.data) {
      expect(PublicAuthorProfileSchema.safeParse(author).success).toBe(true);
      assertMatchesComponent('PublicAuthorProfile', author);
    }

    // 4. /api/v1/qrate contract
    const qrRes = await getQrate(
      makeRequest('http://localhost:3000/api/v1/qrate', { headers: { 'X-API-Key': contractKey } })
    );
    const qrBody = await qrRes.json();
    for (const card of qrBody.data) {
      expect(PublicQrateCardSchema.safeParse(card).success).toBe(true);
      assertMatchesComponent('PublicQrateCard', card);
    }

    // 5. /api/v1/search contract & scope security
    const unauthScopeSearch = await getSearch(
      makeRequest('http://localhost:3000/api/v1/search?q=Sustainable', {
        headers: { 'X-API-Key': catalogOnlyKey }
      })
    );
    expect(unauthScopeSearch.status).toBe(403);

    const searchRes = await getSearch(
      makeRequest('http://localhost:3000/api/v1/search?q=Sustainable', {
        headers: { 'X-API-Key': contractKey }
      })
    );
    expect(searchRes.status).toBe(200);
    const searchBody = await searchRes.json();
    assertMatchesComponent('PublicSearchResponse', searchBody);
    expect(searchBody.data.length).toBeGreaterThanOrEqual(1);
    for (const hit of searchBody.data) {
      expect(PublicSearchHitSchema.safeParse(hit).success).toBe(true);
      assertMatchesComponent('PublicSearchHit', hit);
    }

    // 6. Client IP spoofing resistance (QC P1-T08 compliance)
    const spoofedReq = makeRequest('http://localhost:3000/api/v1/health', {
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.42' }
    });
    expect(extractClientIp(spoofedReq)).toBe('203.0.113.42');
  });
});
