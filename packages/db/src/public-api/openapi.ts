import { API_KEY_TIER_LIMITS, type OpenApiDocument } from '@waims/types';

export type { OpenApiDocument };

const RATE_LIMIT_HEADERS = {
  'X-RateLimit-Limit': { $ref: '#/components/headers/XRateLimitLimit' },
  'X-RateLimit-Remaining': { $ref: '#/components/headers/XRateLimitRemaining' },
  'X-RateLimit-Reset': { $ref: '#/components/headers/XRateLimitReset' },
  'X-Request-Id': { $ref: '#/components/headers/XRequestId' }
};

/**
 * Build the canonical OpenAPI 3.1.0 specification for WAIMS 2.0 Public REST API (P7-T04-S1).
 */
export function buildOpenApiSpec(baseUrl?: string): OpenApiDocument {
  const servers = baseUrl
    ? [
        { url: baseUrl, description: 'Active server' },
        { url: 'https://api.waims.org', description: 'WAIMS Production API' }
      ]
    : [
        { url: 'https://api.waims.org', description: 'WAIMS Production API' },
        { url: 'http://localhost:3000', description: 'Local Development Server' }
      ];

  return {
    openapi: '3.1.0',
    info: {
      title: 'WAIMS 2.0 Public REST API',
      version: '1.0.0',
      summary: 'OpenAPI 3.1 interface for WAIMS published catalog, scholarly authors, and Qrate assessments.',
      description: [
        'The WAIMS 2.0 Public REST API provides authenticated, rate-limited, read-only access to published scholarly books, articles, white papers, public author profiles, and verified 8-dimension Qrate quality scorecards.',
        '',
        '### Authentication',
        'Supply an API key generated in `/developers/keys` using either:',
        '- `X-API-Key: waims_live_<key>`',
        '- `Authorization: Bearer waims_live_<key>`',
        '',
        'Query-string API keys (`?api_key=...`) are strictly rejected to prevent secret leakage in server and proxy logs.',
        '',
        '### Rate Limiting',
        `Per-key sliding-window rate limits apply by tier: Free (${API_KEY_TIER_LIMITS.free.rateLimitPerMinute}/min), Partner (${API_KEY_TIER_LIMITS.partner.rateLimitPerMinute}/min), Institution (${API_KEY_TIER_LIMITS.institution.rateLimitPerMinute}/min), Enterprise (${API_KEY_TIER_LIMITS.enterprise.rateLimitPerMinute}/min). Every response includes \`X-RateLimit-Limit\`, \`X-RateLimit-Remaining\`, and \`X-RateLimit-Reset\` headers.`
      ].join('\n'),
      contact: {
        name: 'WAIMS Developer Platform',
        url: 'https://waims.org/developers/docs',
        email: 'developers@waims.org'
      },
      license: {
        name: 'WAIMS API Terms of Use',
        url: 'https://waims.org/legal/api-terms'
      }
    },
    servers,
    tags: [
      {
        name: 'Catalog',
        description: 'Published books, articles, and white papers with bilingual English/Hindi metadata.'
      },
      {
        name: 'Authors',
        description: 'Public scholarly author profiles with ORCID, Google Scholar, and published works.'
      },
      {
        name: 'Institutions',
        description: 'Verified public academic institutions and their published research portfolios.'
      },
      {
        name: 'Qrate',
        description: 'Verified 8-dimension WAIMS Qrate assessment scorecards and verification badges.'
      },
      {
        name: 'Search',
        description: 'Unified bilingual English/Hindi search across published works, authors, and verified institutions.'
      },
      {
        name: 'API Keys',
        description: 'Session-authenticated developer endpoints to create, list, rotate, and revoke hashed API keys.'
      },
      {
        name: 'System',
        description: 'Health check and machine-readable OpenAPI 3.1 schema endpoints.'
      }
    ],
    security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
    paths: {
      '/api/v1/health': {
        get: {
          tags: ['System'],
          operationId: 'getApiHealth',
          summary: 'Public API health and version check',
          description: 'Unauthenticated liveness endpoint reporting API version, OpenAPI version, and server timestamp.',
          security: [],
          responses: {
            '200': {
              description: 'API is healthy',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/HealthResponse' }
                }
              }
            }
          }
        }
      },
      '/api/v1/openapi.json': {
        get: {
          tags: ['System'],
          operationId: 'getOpenApiJson',
          summary: 'Download OpenAPI 3.1 specification (JSON)',
          security: [],
          responses: {
            '200': {
              description: 'OpenAPI 3.1.0 JSON document',
              content: {
                'application/json': {
                  schema: { type: 'object' }
                }
              }
            }
          }
        }
      },
      '/api/v1/openapi.yaml': {
        get: {
          tags: ['System'],
          operationId: 'getOpenApiYaml',
          summary: 'Download OpenAPI 3.1 specification (YAML)',
          security: [],
          responses: {
            '200': {
              description: 'OpenAPI 3.1.0 YAML document',
              content: {
                'application/yaml': {
                  schema: { type: 'string' }
                }
              }
            }
          }
        }
      },
      '/api/v1/publications': {
        get: {
          tags: ['Catalog'],
          operationId: 'listPublications',
          summary: 'List published publications (books, articles, white papers)',
          description:
            'Canonical published publications endpoint returning paginated books, articles, and white papers. Draft and archived manuscripts are never exposed. Requires `catalog:read` scope.',
          'x-required-scope': 'catalog:read',
          parameters: [
            {
              name: 'q',
              in: 'query',
              description: 'Full-text filter matching English or Hindi title, description, keywords, or author name.',
              schema: { type: 'string', maxLength: 200 }
            },
            {
              name: 'type',
              in: 'query',
              description: 'Filter by publication type.',
              schema: { type: 'string', enum: ['book', 'article', 'white_paper'] }
            },
            {
              name: 'theme',
              in: 'query',
              description: 'Filter by thematic subject (case-insensitive substring match).',
              schema: { type: 'string', maxLength: 100 }
            },
            {
              name: 'language',
              in: 'query',
              description: 'Filter by publication language.',
              schema: { type: 'string', enum: ['en', 'hi', 'bilingual'] }
            },
            {
              name: 'authorId',
              in: 'query',
              description: 'Filter by author UUID.',
              schema: { type: 'string', format: 'uuid' }
            },
            {
              name: 'minQrateScore',
              in: 'query',
              description: 'Minimum verified Qrate overall score (0–10).',
              schema: { type: 'number', minimum: 0, maximum: 10 }
            },
            {
              name: 'sort',
              in: 'query',
              description: 'Sort order.',
              schema: { type: 'string', enum: ['newest', 'qrate_desc', 'title_asc'], default: 'newest' }
            },
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/LimitParam' }
          ],
          responses: {
            '200': {
              description: 'Paginated publications response',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data', 'pagination'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/PublicCatalogItem' }
                      },
                      pagination: { $ref: '#/components/schemas/PaginationMeta' }
                    }
                  }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/publications/{idOrSlug}': {
        get: {
          tags: ['Catalog'],
          operationId: 'getPublication',
          summary: 'Get a single published publication by UUID or slug',
          description:
            'Retrieves full public metadata and embedded Qrate scorecard for a published publication. Requires `catalog:read` scope.',
          'x-required-scope': 'catalog:read',
          parameters: [
            {
              name: 'idOrSlug',
              in: 'path',
              required: true,
              description: 'Publication UUID or URL slug.',
              schema: { type: 'string' }
            }
          ],
          responses: {
            '200': {
              description: 'Published publication details',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: { $ref: '#/components/schemas/PublicCatalogItemDetail' }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/catalog': {
        get: {
          tags: ['Catalog'],
          operationId: 'listCatalog',
          summary: 'List published catalog works',
          description:
            'Returns a paginated list of published WAIMS books, articles, and white papers. Draft and archived manuscripts are never exposed. Requires `catalog:read` scope.',
          'x-required-scope': 'catalog:read',
          parameters: [
            {
              name: 'q',
              in: 'query',
              description: 'Full-text filter matching English or Hindi title, description, keywords, or author name.',
              schema: { type: 'string', maxLength: 200 }
            },
            {
              name: 'type',
              in: 'query',
              description: 'Filter by publication type.',
              schema: { type: 'string', enum: ['book', 'article', 'white_paper'] }
            },
            {
              name: 'theme',
              in: 'query',
              description: 'Filter by thematic subject (case-insensitive substring match).',
              schema: { type: 'string', maxLength: 100 }
            },
            {
              name: 'language',
              in: 'query',
              description: 'Filter by publication language.',
              schema: { type: 'string', enum: ['en', 'hi', 'bilingual'] }
            },
            {
              name: 'authorId',
              in: 'query',
              description: 'Filter by author UUID.',
              schema: { type: 'string', format: 'uuid' }
            },
            {
              name: 'minQrateScore',
              in: 'query',
              description: 'Minimum verified Qrate overall score (0–10).',
              schema: { type: 'number', minimum: 0, maximum: 10 }
            },
            {
              name: 'sort',
              in: 'query',
              description: 'Sort order.',
              schema: { type: 'string', enum: ['newest', 'qrate_desc', 'title_asc'], default: 'newest' }
            },
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/LimitParam' }
          ],
          responses: {
            '200': {
              description: 'Paginated catalog response',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data', 'pagination'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/PublicCatalogItem' }
                      },
                      pagination: { $ref: '#/components/schemas/PaginationMeta' }
                    }
                  }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/catalog/{idOrSlug}': {
        get: {
          tags: ['Catalog'],
          operationId: 'getCatalogItem',
          summary: 'Get a single published work by UUID or slug',
          description:
            'Retrieves detailed metadata and embedded Qrate scorecard for a published catalog item. Requires `catalog:read` scope.',
          'x-required-scope': 'catalog:read',
          parameters: [
            {
              name: 'idOrSlug',
              in: 'path',
              required: true,
              description: 'Publication UUID or URL slug.',
              schema: { type: 'string' }
            }
          ],
          responses: {
            '200': {
              description: 'Published catalog item details',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: { $ref: '#/components/schemas/PublicCatalogItemDetail' }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/authors': {
        get: {
          tags: ['Authors'],
          operationId: 'listAuthors',
          summary: 'List public scholarly author profiles',
          description:
            'Returns public author directory profiles with ORCID, institution, and published counts. Private emails and internal account metadata are never returned. Requires `authors:read` scope.',
          'x-required-scope': 'authors:read',
          parameters: [
            {
              name: 'q',
              in: 'query',
              description: 'Search by author name, institution, research stream, or academic bio.',
              schema: { type: 'string', maxLength: 200 }
            },
            {
              name: 'institution',
              in: 'query',
              description: 'Filter by institution name.',
              schema: { type: 'string', maxLength: 150 }
            },
            {
              name: 'stream',
              in: 'query',
              description: 'Filter by PhD/research stream.',
              schema: { type: 'string', maxLength: 150 }
            },
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/LimitParam' }
          ],
          responses: {
            '200': {
              description: 'Paginated public author profiles',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data', 'pagination'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/PublicAuthorProfile' }
                      },
                      pagination: { $ref: '#/components/schemas/PaginationMeta' }
                    }
                  }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/authors/{id}': {
        get: {
          tags: ['Authors'],
          operationId: 'getAuthorById',
          summary: 'Get a public author profile and their published works',
          description: 'Retrieves a single public author profile along with their published catalog works. Requires `authors:read` scope.',
          'x-required-scope': 'authors:read',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Author UUID.',
              schema: { type: 'string', format: 'uuid' }
            }
          ],
          responses: {
            '200': {
              description: 'Author profile with published works',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: { $ref: '#/components/schemas/PublicAuthorDetail' }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/institutions': {
        get: {
          tags: ['Institutions'],
          operationId: 'listInstitutions',
          summary: 'List verified public academic institutions',
          description:
            'Returns verified public academic institutions and aggregate publication counts. Unverified institutions, billing emails, and private quota fields are never exposed. Requires `institutions:read` scope.',
          'x-required-scope': 'institutions:read',
          parameters: [
            {
              name: 'q',
              in: 'query',
              description: 'Search by institution name, city, state, or slug.',
              schema: { type: 'string', maxLength: 200 }
            },
            {
              name: 'country',
              in: 'query',
              description: 'Filter by country name.',
              schema: { type: 'string', maxLength: 100 }
            },
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/LimitParam' }
          ],
          responses: {
            '200': {
              description: 'Paginated verified institutions',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data', 'pagination'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/PublicInstitutionProfile' }
                      },
                      pagination: { $ref: '#/components/schemas/PaginationMeta' }
                    }
                  }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/institutions/{idOrSlug}': {
        get: {
          tags: ['Institutions'],
          operationId: 'getInstitution',
          summary: 'Get a verified institution profile, public researchers, and published works',
          description:
            'Retrieves public profile details for a verified institution by UUID or slug. Requires `institutions:read` scope.',
          'x-required-scope': 'institutions:read',
          parameters: [
            {
              name: 'idOrSlug',
              in: 'path',
              required: true,
              description: 'Institution UUID or URL slug.',
              schema: { type: 'string' }
            }
          ],
          responses: {
            '200': {
              description: 'Verified institution profile with works and authors',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: { $ref: '#/components/schemas/PublicInstitutionDetail' }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/search': {
        get: {
          tags: ['Search'],
          operationId: 'searchPublicCatalog',
          summary: 'Unified bilingual English/Hindi search across publications, authors, and institutions',
          description:
            'Searches published works, public author profiles, and verified institutions with relevance ranking and facet counts. Requires `search:read` scope.',
          'x-required-scope': 'search:read',
          parameters: [
            {
              name: 'q',
              in: 'query',
              required: true,
              description: 'Search query (English or Hindi Devanagari).',
              schema: { type: 'string', minLength: 1, maxLength: 200 }
            },
            {
              name: 'entityType',
              in: 'query',
              description: 'Restrict search to a specific entity type.',
              schema: { type: 'string', enum: ['all', 'publication', 'author', 'institution'], default: 'all' }
            },
            {
              name: 'language',
              in: 'query',
              description: 'Filter publication hits by language.',
              schema: { type: 'string', enum: ['en', 'hi', 'bilingual'] }
            },
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/LimitParam' }
          ],
          responses: {
            '200': {
              description: 'Ranked public search results with facets',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PublicSearchResponse' }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/qrate': {
        get: {
          tags: ['Qrate'],
          operationId: 'listQrateCards',
          summary: 'List verified WAIMS Qrate scorecards',
          description:
            'Returns verified 8-dimension Qrate quality cards for published works. Requires `qrate:read` scope.',
          'x-required-scope': 'qrate:read',
          parameters: [
            {
              name: 'gradeBand',
              in: 'query',
              description: 'Filter by Qrate grade band.',
              schema: { type: 'string', enum: ['A+++', 'A++', 'A+', 'A', 'B++', 'B+', 'B'] }
            },
            {
              name: 'minScore',
              in: 'query',
              description: 'Minimum overall Qrate score (0–10).',
              schema: { type: 'number', minimum: 0, maximum: 10 }
            },
            {
              name: 'publicationId',
              in: 'query',
              description: 'Filter by publication UUID.',
              schema: { type: 'string', format: 'uuid' }
            },
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/LimitParam' }
          ],
          responses: {
            '200': {
              description: 'Paginated verified Qrate cards',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data', 'pagination'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/PublicQrateCard' }
                      },
                      pagination: { $ref: '#/components/schemas/PaginationMeta' }
                    }
                  }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/v1/qrate/{publicationId}': {
        get: {
          tags: ['Qrate'],
          operationId: 'getQrateCardByPublication',
          summary: 'Get verified Qrate card for a publication',
          description: 'Retrieves the full 8-dimension Qrate radar scorecard and badge URL for a published work. Requires `qrate:read` scope.',
          'x-required-scope': 'qrate:read',
          parameters: [
            {
              name: 'publicationId',
              in: 'path',
              required: true,
              description: 'Publication UUID.',
              schema: { type: 'string', format: 'uuid' }
            }
          ],
          responses: {
            '200': {
              description: 'Verified Qrate scorecard',
              headers: RATE_LIMIT_HEADERS,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: { $ref: '#/components/schemas/PublicQrateCard' }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/TooManyRequests' }
          }
        }
      },
      '/api/developer/keys': {
        get: {
          tags: ['API Keys'],
          operationId: 'listDeveloperApiKeys',
          summary: 'List your API keys (Session + RBAC)',
          description:
            'Lists hashed API key metadata for the signed-in user (or all keys for admins). Plaintext secrets and hashes are never returned.',
          security: [{ SessionCookie: [] }],
          responses: {
            '200': {
              description: 'List of API key summaries',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/ApiKeySummary' }
                      }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' }
          }
        },
        post: {
          tags: ['API Keys'],
          operationId: 'createDeveloperApiKey',
          summary: 'Create a new hashed API key (Session + RBAC)',
          description:
            'Generates a 256-bit API key, stores only its HMAC-SHA256 hash, and returns the plaintext secret ONCE.',
          security: [{ SessionCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateApiKeyRequest' }
              }
            }
          },
          responses: {
            '201': {
              description: 'API key provisioned (plaintext shown once)',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/CreateApiKeyResponse' }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' }
          }
        }
      },
      '/api/developer/keys/{id}': {
        get: {
          tags: ['API Keys'],
          operationId: 'getDeveloperApiKey',
          summary: 'Get API key metadata and usage stats',
          security: [{ SessionCookie: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' }
            }
          ],
          responses: {
            '200': {
              description: 'API key summary and usage telemetry',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiKeySummary' }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' }
          }
        },
        delete: {
          tags: ['API Keys'],
          operationId: 'revokeDeveloperApiKey',
          summary: 'Revoke an API key immediately',
          security: [{ SessionCookie: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' }
            }
          ],
          responses: {
            '200': {
              description: 'API key revoked',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', const: true },
                      data: { $ref: '#/components/schemas/ApiKeySummary' }
                    }
                  }
                }
              }
            },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' }
          }
        }
      },
      '/api/developer/keys/{id}/rotate': {
        post: {
          tags: ['API Keys'],
          operationId: 'rotateDeveloperApiKey',
          summary: 'Atomically rotate an API key',
          description:
            'Creates a replacement key with identical scopes/tier, immediately revokes the old key, and returns the new plaintext key ONCE.',
          security: [{ SessionCookie: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' }
            }
          ],
          responses: {
            '200': {
              description: 'API key rotated',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/CreateApiKeyResponse' }
                }
              }
            },
            '400': { $ref: '#/components/responses/BadRequest' },
            '401': { $ref: '#/components/responses/Unauthorized' },
            '403': { $ref: '#/components/responses/Forbidden' },
            '404': { $ref: '#/components/responses/NotFound' }
          }
        }
      }
    },
    components: {
      securitySchemes: {
        ApiKeyHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'WAIMS Public API key (format: waims_live_<64-hex> or waims_test_<64-hex>).'
        },
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'WAIMS API Key',
          description: 'Alternative header format: Authorization: Bearer waims_live_<64-hex>.'
        },
        SessionCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'waims_session',
          description: 'HttpOnly WAIMS platform session cookie for developer key management.'
        }
      },
      headers: {
        XRateLimitLimit: {
          description: 'Maximum number of requests permitted per 60-second sliding window for this API key.',
          schema: { type: 'integer', example: 300 }
        },
        XRateLimitRemaining: {
          description: 'Remaining requests in the current 60-second sliding window.',
          schema: { type: 'integer', example: 299 }
        },
        XRateLimitReset: {
          description: 'Seconds until the sliding rate-limit window resets.',
          schema: { type: 'integer', example: 60 }
        },
        XRequestId: {
          description: 'Unique correlation identifier for tracing and support.',
          schema: { type: 'string', format: 'uuid' }
        }
      },
      parameters: {
        PageParam: {
          name: 'page',
          in: 'query',
          description: '1-based page number.',
          schema: { type: 'integer', minimum: 1, default: 1 }
        },
        LimitParam: {
          name: 'limit',
          in: 'query',
          description: 'Items per page (max 100).',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 }
        }
      },
      responses: {
        BadRequest: {
          description: 'Invalid query or request body parameters',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        Unauthorized: {
          description: 'Missing, malformed, invalid, expired, or revoked credentials',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        Forbidden: {
          description: 'Authenticated principal lacks required scope or RBAC permission',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        NotFound: {
          description: 'Requested resource was not found',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        TooManyRequests: {
          description: 'Per-key rate limit exceeded',
          headers: {
            ...RATE_LIMIT_HEADERS,
            'Retry-After': {
              description: 'Seconds to wait before retrying.',
              schema: { type: 'integer' }
            }
          },
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        }
      },
      schemas: {
        HealthResponse: {
          type: 'object',
          required: ['status', 'version', 'openapi', 'timestamp'],
          properties: {
            status: { type: 'string', enum: ['ok'] },
            version: { type: 'string', example: '1.0.0' },
            openapi: { type: 'string', example: '3.1.0' },
            timestamp: { type: 'string', format: 'date-time' }
          }
        },
        PaginationMeta: {
          type: 'object',
          required: ['page', 'limit', 'total', 'totalPages', 'hasNext', 'hasPrev'],
          properties: {
            page: { type: 'integer', minimum: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100 },
            total: { type: 'integer', minimum: 0 },
            totalPages: { type: 'integer', minimum: 0 },
            hasNext: { type: 'boolean' },
            hasPrev: { type: 'boolean' }
          }
        },
        ApiErrorResponse: {
          type: 'object',
          required: ['success', 'error'],
          properties: {
            success: { type: 'boolean', const: false },
            error: {
              type: 'object',
              required: ['code', 'message', 'requestId'],
              properties: {
                code: { type: 'string', example: 'RATE_LIMIT_EXCEEDED' },
                message: { type: 'string' },
                requestId: { type: 'string', format: 'uuid' },
                docsUrl: { type: 'string', format: 'uri' }
              }
            }
          }
        },
        PublicAuthorBrief: {
          type: 'object',
          required: ['id', 'name'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            title: { type: ['string', 'null'] },
            institution: { type: ['string', 'null'] },
            orcidId: { type: ['string', 'null'] }
          }
        },
        PublicQrateDimensionScore: {
          type: 'object',
          required: ['dimension', 'label', 'score', 'weight'],
          properties: {
            dimension: {
              type: 'string',
              enum: [
                'research_depth',
                'innovation',
                'social_benefit',
                'sdg_alignment',
                'green_env',
                'energy',
                'academic_rigor',
                'contributor_credibility'
              ]
            },
            label: { type: 'string' },
            score: { type: 'number', minimum: 0, maximum: 10 },
            weight: { type: 'number' },
            rationale: { type: 'string' }
          }
        },
        PublicQrateCard: {
          type: 'object',
          required: [
            'id',
            'publicationId',
            'publicationTitle',
            'publicationSlug',
            'overallGrade',
            'overallScore',
            'dimensions',
            'badgeUrl',
            'verificationUrl',
            'verifiedAt'
          ],
          properties: {
            id: { type: 'string', format: 'uuid' },
            publicationId: { type: 'string', format: 'uuid' },
            publicationTitle: { type: 'string' },
            publicationSlug: { type: 'string' },
            overallGrade: { type: 'string', enum: ['A+++', 'A++', 'A+', 'A', 'B++', 'B+', 'B'] },
            overallScore: { type: 'number', minimum: 0, maximum: 10 },
            dimensions: {
              type: 'array',
              items: { $ref: '#/components/schemas/PublicQrateDimensionScore' }
            },
            badgeUrl: { type: 'string', format: 'uri' },
            verificationUrl: { type: 'string', format: 'uri' },
            verifiedAt: { type: 'string', format: 'date-time' }
          }
        },
        PublicCatalogItem: {
          type: 'object',
          required: ['id', 'type', 'title', 'slug', 'keywords', 'language', 'pageCount', 'publishedAt', 'author'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            type: { type: 'string', enum: ['book', 'article', 'white_paper'] },
            title: { type: 'string' },
            subtitle: { type: ['string', 'null'] },
            hindiTitle: { type: ['string', 'null'] },
            description: { type: ['string', 'null'] },
            hindiDescription: { type: ['string', 'null'] },
            slug: { type: 'string' },
            bookType: { type: ['string', 'null'], enum: ['common', 'individual', 'institutional', null] },
            theme: { type: ['string', 'null'] },
            keywords: { type: 'array', items: { type: 'string' } },
            language: { type: 'string', enum: ['en', 'hi', 'bilingual'] },
            isbn: { type: ['string', 'null'] },
            doi: { type: ['string', 'null'] },
            pageCount: { type: 'integer', minimum: 0 },
            coverUrl: { type: ['string', 'null'] },
            publishedAt: { type: 'string', format: 'date-time' },
            author: { $ref: '#/components/schemas/PublicAuthorBrief' },
            qrate: {
              type: ['object', 'null'],
              properties: {
                overallGrade: { type: 'string' },
                overallScore: { type: 'number' },
                badgeUrl: { type: 'string', format: 'uri' }
              }
            }
          }
        },
        PublicCatalogItemDetail: {
          allOf: [
            { $ref: '#/components/schemas/PublicCatalogItem' },
            {
              type: 'object',
              properties: {
                qrateCard: {
                  oneOf: [{ $ref: '#/components/schemas/PublicQrateCard' }, { type: 'null' }]
                }
              }
            }
          ]
        },
        PublicAuthorProfile: {
          type: 'object',
          required: ['id', 'name', 'publishedWorksCount', 'joinedAt'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            title: { type: ['string', 'null'] },
            phdStream: { type: ['string', 'null'] },
            designation: { type: ['string', 'null'] },
            institution: { type: ['string', 'null'] },
            academicSummary: { type: ['string', 'null'] },
            photoUrl: { type: ['string', 'null'] },
            orcidId: { type: ['string', 'null'] },
            googleScholarId: { type: ['string', 'null'] },
            websiteUrl: { type: ['string', 'null'] },
            publishedWorksCount: { type: 'integer', minimum: 0 },
            averageQrateScore: { type: ['number', 'null'] },
            joinedAt: { type: 'string', format: 'date-time' }
          }
        },
        PublicAuthorDetail: {
          allOf: [
            { $ref: '#/components/schemas/PublicAuthorProfile' },
            {
              type: 'object',
              properties: {
                works: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PublicCatalogItem' }
                }
              }
            }
          ]
        },
        PublicInstitutionProfile: {
          type: 'object',
          required: [
            'id',
            'name',
            'slug',
            'country',
            'verified',
            'publishedWorksCount',
            'researchersCount',
            'joinedAt'
          ],
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            slug: { type: 'string' },
            city: { type: ['string', 'null'] },
            state: { type: ['string', 'null'] },
            country: { type: 'string' },
            websiteUrl: { type: ['string', 'null'], format: 'uri' },
            verified: { type: 'boolean', const: true },
            publishedWorksCount: { type: 'integer', minimum: 0 },
            researchersCount: { type: 'integer', minimum: 0 },
            averageQrateScore: { type: ['number', 'null'] },
            joinedAt: { type: 'string', format: 'date-time' }
          }
        },
        PublicInstitutionDetail: {
          allOf: [
            { $ref: '#/components/schemas/PublicInstitutionProfile' },
            {
              type: 'object',
              properties: {
                works: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PublicCatalogItem' }
                },
                authors: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PublicAuthorProfile' }
                }
              }
            }
          ]
        },
        PublicSearchHit: {
          type: 'object',
          required: ['entityType', 'id', 'title', 'relevanceScore', 'url'],
          properties: {
            entityType: { type: 'string', enum: ['publication', 'author', 'institution'] },
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            subtitle: { type: ['string', 'null'] },
            slug: { type: ['string', 'null'] },
            language: { type: ['string', 'null'] },
            qrateGrade: { type: ['string', 'null'] },
            qrateScore: { type: ['number', 'null'] },
            relevanceScore: { type: 'number', minimum: 0, maximum: 1 },
            url: { type: 'string' }
          }
        },
        PublicSearchResponse: {
          type: 'object',
          required: ['success', 'query', 'data', 'facets', 'pagination'],
          properties: {
            success: { type: 'boolean', const: true },
            query: { type: 'string' },
            data: {
              type: 'array',
              items: { $ref: '#/components/schemas/PublicSearchHit' }
            },
            facets: {
              type: 'object',
              required: ['publications', 'authors', 'institutions'],
              properties: {
                publications: { type: 'integer', minimum: 0 },
                authors: { type: 'integer', minimum: 0 },
                institutions: { type: 'integer', minimum: 0 }
              }
            },
            pagination: { $ref: '#/components/schemas/PaginationMeta' }
          }
        },
        CreateApiKeyRequest: {
          type: 'object',
          required: ['name', 'scopes'],
          properties: {
            name: { type: 'string', minLength: 3, maxLength: 80 },
            scopes: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'string',
                enum: ['catalog:read', 'authors:read', 'institutions:read', 'qrate:read', 'search:read']
              }
            },
            environment: { type: 'string', enum: ['live', 'test'], default: 'live' },
            tier: { type: 'string', enum: ['free', 'partner', 'institution', 'enterprise'], default: 'free' },
            rateLimitPerMinute: { type: 'integer', minimum: 10, maximum: 5000 },
            expiresInDays: { type: ['integer', 'null'], minimum: 1, maximum: 365 }
          }
        },
        ApiKeySummary: {
          type: 'object',
          required: [
            'id',
            'ownerId',
            'name',
            'keyPrefix',
            'lastFour',
            'environment',
            'scopes',
            'tier',
            'rateLimitPerMinute',
            'status',
            'requestCount',
            'createdAt'
          ],
          properties: {
            id: { type: 'string', format: 'uuid' },
            ownerId: { type: 'string' },
            name: { type: 'string' },
            keyPrefix: { type: 'string' },
            lastFour: { type: 'string' },
            environment: { type: 'string', enum: ['live', 'test'] },
            scopes: {
              type: 'array',
              items: {
                type: 'string',
                enum: ['catalog:read', 'authors:read', 'institutions:read', 'qrate:read', 'search:read']
              }
            },
            tier: { type: 'string', enum: ['free', 'partner', 'institution', 'enterprise'] },
            rateLimitPerMinute: { type: 'integer' },
            status: { type: 'string', enum: ['active', 'revoked', 'expired'] },
            requestCount: { type: 'integer' },
            lastUsedAt: { type: ['string', 'null'], format: 'date-time' },
            expiresAt: { type: ['string', 'null'], format: 'date-time' },
            revokedAt: { type: ['string', 'null'], format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        CreateApiKeyResponse: {
          type: 'object',
          required: ['apiKey', 'plaintextKey', 'warning'],
          properties: {
            apiKey: { $ref: '#/components/schemas/ApiKeySummary' },
            plaintextKey: { type: 'string' },
            warning: { type: 'string' }
          }
        }
      }
    }
  };
}

/**
 * Deterministic, dependency-free YAML serializer for OpenAPI 3.1 documents.
 */
function formatYamlScalar(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  const str = String(value);
  if (str.includes('\n')) {
    return JSON.stringify(str);
  }
  if (
    str === '' ||
    /^(true|false|null|~|yes|no|on|off)$/i.test(str) ||
    /^[0-9.-]/.test(str) ||
    /[:#{}[\],&*?|>!%@`"'\\]/.test(str) ||
    str.trim() !== str
  ) {
    return JSON.stringify(str);
  }
  return str;
}

function serializeYamlNode(node: unknown, indent: number): string {
  const pad = ' '.repeat(indent);

  if (node === null || typeof node !== 'object') {
    return formatYamlScalar(node);
  }

  if (Array.isArray(node)) {
    if (node.length === 0) return '[]';
    return node
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          if (Array.isArray(item)) {
            return `${pad}- ${serializeYamlNode(item, indent + 2)}`;
          }
          const entries = Object.entries(item as Record<string, unknown>).filter(
            ([, v]) => v !== undefined
          );
          if (entries.length === 0) return `${pad}- {}`;
          const [firstKey, firstVal] = entries[0];
          const firstLine =
            firstVal !== null && typeof firstVal === 'object' && (!Array.isArray(firstVal) || firstVal.length > 0)
              ? `${pad}- ${formatYamlScalar(firstKey)}:\n${serializeYamlNode(firstVal, indent + 4)}`
              : `${pad}- ${formatYamlScalar(firstKey)}: ${formatYamlScalar(firstVal)}`;
          const rest = entries.slice(1).map(([k, v]) => {
            if (v !== null && typeof v === 'object' && (!Array.isArray(v) || v.length > 0)) {
              return `${pad}  ${formatYamlScalar(k)}:\n${serializeYamlNode(v, indent + 4)}`;
            }
            return `${pad}  ${formatYamlScalar(k)}: ${formatYamlScalar(v)}`;
          });
          return [firstLine, ...rest].join('\n');
        }
        return `${pad}- ${formatYamlScalar(item)}`;
      })
      .join('\n');
  }

  const entries = Object.entries(node as Record<string, unknown>).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return '{}';

  return entries
    .map(([key, val]) => {
      const renderedKey = formatYamlScalar(key);
      if (val !== null && typeof val === 'object') {
        if (Array.isArray(val) && val.length === 0) {
          return `${pad}${renderedKey}: []`;
        }
        if (!Array.isArray(val) && Object.keys(val).length === 0) {
          return `${pad}${renderedKey}: {}`;
        }
        return `${pad}${renderedKey}:\n${serializeYamlNode(val, indent + 2)}`;
      }
      return `${pad}${renderedKey}: ${formatYamlScalar(val)}`;
    })
    .join('\n');
}

export function serializeOpenApiToYaml(spec: OpenApiDocument): string {
  return `${serializeYamlNode(spec, 0)}\n`;
}
