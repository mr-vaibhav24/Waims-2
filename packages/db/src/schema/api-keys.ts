import { pgTable, text, timestamp, uuid, integer, index } from 'drizzle-orm/pg-core';
import { users, institutions } from './users';

/**
 * Public REST API Keys (P7-T04-S2)
 * Only cryptographic hashes (SHA-256 / HMAC-SHA256) are stored in key_hash.
 * Plaintext API keys are generated once at creation and NEVER persisted.
 */
export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    institutionId: uuid('institution_id').references(() => institutions.id, {
      onDelete: 'set null'
    }),
    name: text('name').notNull(),
    keyPrefix: text('key_prefix').notNull(), // e.g., waims_live_a1b2c3d4
    keyHash: text('key_hash').notNull().unique(), // SHA-256 / HMAC-SHA256 digest
    lastFour: text('last_four').notNull(), // Last 4 characters for display masking
    environment: text('environment').notNull().default('live'), // live | test
    scopesJson: text('scopes_json').notNull(), // JSON array of ApiKeyScope
    tier: text('tier').notNull().default('free'), // free | partner | institution | enterprise
    rateLimitPerMinute: integer('rate_limit_per_minute').notNull().default(60),
    status: text('status').notNull().default('active'), // active | revoked | expired
    requestCount: integer('request_count').notNull().default(0),
    lastUsedAt: timestamp('last_used_at'),
    lastUsedIp: text('last_used_ip'),
    expiresAt: timestamp('expires_at'),
    revokedAt: timestamp('revoked_at'),
    revokedBy: uuid('revoked_by').references(() => users.id, { onDelete: 'set null' }),
    revokeReason: text('revoke_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull()
  },
  (table) => [
    index('api_keys_owner_idx').on(table.ownerId),
    index('api_keys_prefix_idx').on(table.keyPrefix),
    index('api_keys_status_idx').on(table.status)
  ]
);

/**
 * Append-only usage telemetry for Public REST API metering & abuse detection.
 */
export const apiKeyUsageLogs = pgTable(
  'api_key_usage_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    apiKeyId: uuid('api_key_id')
      .references(() => apiKeys.id, { onDelete: 'cascade' })
      .notNull(),
    endpoint: text('endpoint').notNull(),
    method: text('method').notNull(),
    statusCode: integer('status_code').notNull(),
    latencyMs: integer('latency_ms').notNull().default(0),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').defaultNow().notNull()
  },
  (table) => [
    index('api_key_usage_key_idx').on(table.apiKeyId),
    index('api_key_usage_created_idx').on(table.createdAt)
  ]
);
